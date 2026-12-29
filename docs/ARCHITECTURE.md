# CompanyLens Architecture

This document describes the actual implemented architecture of CompanyLens, mapping each layer to its source files, primary exports, and rationale.

## Architectural Principles

1. **Deterministic client-side pipeline:** All parsing, validation, normalization, reconciliation, anomaly detection, and story generation run locally in the browser with no backend, database, auth, or external AI APIs. Identical input always yields identical output.
2. **Framework-free domain layer:** Modules under `src/domain/` import only TypeScript types and `zod` — zero React, DOM, Recharts, or Node APIs. `tsconfig.node.json` compiles `tests/` against `src/domain/` with `lib: ["ES2023"]` and no DOM library, enforcing this boundary at compile time.
3. **Immutability & source preservation:** Original `filings.json` and `public/data/filings.json` remain untouched. Caller inputs are deep-cloned via `cloneUnknown` before capture, unknown fields are preserved in `extraFields`, and suspicious figures are never silently modified.
4. **Epistemic transparency:** Every metric and narrative insight distinguishes reported facts, calculated metrics, rule-based observations, and unresolved uncertainties.

## Layer Overview

| Layer | Directory / Files | Responsibility |
| --- | --- | --- |
| Source Data | `filings.json`, `public/data/filings.json` | Untouched ground-truth dataset and static Vite copy served at `/data/filings.json`. |
| I/O Boundary | `src/utils/loadFilings.ts` | Fetches JSON over HTTP and delegates raw text to `parseAndProcessFilingsJson`. Returns structured fatal issues on network/HTTP/read errors. |
| Validation & Normalization | `src/domain/{types,schemas,dates,money,financialYear,deduplication,pipeline}.ts` | Zod v4 validation, strict date/money/FY normalization, equivalent duplicate consolidation, conflict retention, and deterministic sorting. |
| Intelligence & Analytics | `src/domain/{intelligenceTypes,reconciliation,analytics,loans,corporateEvents,anomalies,intelligence}.ts` | Accounts reconciliation, continuous FY series, full-precision metrics, loan pairing, governance timeline, and configurable anomaly detection. |
| Narrative Engine | `src/domain/{storyTypes,story}.ts` | Deterministic evidence-backed executive summary and ordered insights generated from `CompanyIntelligence`. |
| View Utilities & Hooks | `src/utils/{formatters,sourceExplorer}.ts`, `src/hooks/{useCompanyLensData,useDialogA11y}.ts` | Indian currency/date formatters, raw-occurrence expansion & pure filtering, pipeline orchestration hook, and accessible modal/drawer hook. |
| Presentation & Shell | `src/App.tsx`, `src/components/**` | Responsive navy/teal dashboard shell, five primary views, Recharts visualizations, and `SourceInspectorDrawer`. |

## Detailed Pipeline Walkthrough

### 1. Data Ingestion & Validation (`loadFilings.ts`, `schemas.ts`, `pipeline.ts`)

- `loadFilingsFromUrl(url, fetchImpl)` isolates browser `fetch` from pure domain logic and accepts an injectable `fetchImpl` for testing.
- `parseAndProcessFilingsJson(rawJson)` catches `JSON.parse` failures and emits a fatal `MALFORMED_JSON` issue.
- `validateDatasetRoot(input)` validates the root object using Zod v4 `z.looseObject`, separating fatal dataset-level errors from empty-dataset warnings (`EMPTY_DATASET`).
- `validateRawFiling(item, index)` dispatches per-category Zod schemas for all 8 supported filing types (`Incorporation`, `Accounts`, `Annual return`, `Share allotment`, `Loan registered`, `Loan repaid`, `Director joined`, `Director left`). Invalid records are retained in `invalidRecords` while valid records proceed. Unknown keys are captured into `extraDatasetFields` and `extraFields`.

### 2. Normalization (`dates.ts`, `money.ts`, `financialYear.ts`)

- `normalizeFilingDate(input)`: Strictly parses `YYYY-MM-DD` and Indian day-first `DD/MM/YYYY` with Gregorian calendar and leap-year validation (`isLeapYear`). Avoids `Date.parse` and local timezone shifts. Rejects unsupported/ambiguous formats.
- `resolveMonetaryUnit(input)` & `normalizeMoney(rawValue, rawUnit, options)`: Resolves approved case-insensitive aliases for `inr`, `lakhs`, and `crores`. Scales decimals via exact base-10 string shifting (`scaleByPowerOfTen`) to avoid binary floating-point drift without rounding. Allows negative values only where semantically valid (`profit`).
- `normalizeFinancialYear(input)`: Normalizes Indian April–March financial-year strings into canonical `FY YYYY–YY` (en-dash), requiring `endYear === startYear + 1` and handling century rollover (`1999-00` → `FY 1999–00`).

### 3. Deduplication & Deterministic Sorting (`deduplication.ts`)

- `deduplicateNormalizedFilings(records)`: Groups normalized records by `id` and compares canonical semantic fields (ignoring presentation-only format differences such as `"29/10/2019"` vs. `"2019-10-29"` or equivalent unit aliases).
  - Equivalent duplicates consolidate into the first occurrence by `sourceRef.index` while preserving every `sourceRef` and emitting `DUPLICATE_EQUIVALENT_CONSOLIDATED`.
  - Conflicting records sharing an `id` are all retained, flagged `hasIdConflict: true`, and accompanied by `DUPLICATE_ID_CONFLICT`.
- `sortNormalizedFilings(records)`: Orders deterministically by `filed.iso` ascending → `id` ascending (code-unit order, locale-independent) → `sourceRef.index` ascending.

### 4. Financial Reconciliation & Analytics (`reconciliation.ts`, `analytics.ts`)

- `reconcileAnnualAccounts(records)`: Groups unique `Accounts` by canonical FY and counts raw occurrences via unique `sourceRef.index` (`Set<number>`) so conflicting duplicates are never double-counted. Selects explicitly marked revisions (`/\brevised\b/i` in `note`) over originals, preserves superseded records, computes `AccountRevisionDiff`, and marks ambiguous unmarked duplicates, same-day competing revisions, or ID conflicts as `unresolved`.
- `buildFinancialSeries(reconciliation, options)`: Generates a continuous FY array from earliest to latest reconciled period, keeping missing years explicitly present with `null` values. Computes `yoyRevenueGrowthPct`, `yoyProfitGrowthPct` (only when `previous > 0`), `marginChangePp`, and `profitLossTransition` strictly across consecutive years (`prev.endYear === curr.startYear`).
- `calculateFinancialSummary(series)`: Computes latest KPIs, revenue extremes, profitable/loss-making/breakeven year lists, coverage ratio/percentage, and `calculateRevenueCagr(series)` while flagging suspicious-value distortion.

### 5. Anomaly Detection, Loans & Corporate Events (`anomalies.ts`, `loans.ts`, `corporateEvents.ts`, `intelligence.ts`)

- `detectDataQualityIssues(input)`: Evaluates configurable heuristic rules (`DEFAULT_ANOMALY_THRESHOLDS`, status `'approved_default'`):
  - Single-year scale inconsistency troughs/spikes (`>= 10×` on both sides).
  - Large consecutive YoY drops (`<= -50%`) and jumps (`>= +200%`).
  - Missing financial periods, duplicate consolidations, ID conflicts, revised/unresolved accounts, loan conflicts, and Phase 3 validation issues.
- `reconcileLoanEvents(records)`: Matches `Loan registered` and `Loan repaid` only on normalized lender name + exact INR amount. Unambiguous repayment preceding registration yields `chronology_conflict` and `outstandingBalanceInr: null`. Ambiguous multi-candidate matches stay `unresolved` without guessing.
- `buildCorporateEventSummary(records)`: Extracts chronological timeline events, director changes, share allotments, and latest observed shareholder count explicitly flagged `verifiedCurrent: false`.
- `buildCompanyIntelligence(pipelineResult, options)`: Orchestrates everything in two deterministic passes so Pass 2 of `buildFinancialSeries` receives suspicious-year flags and linked issue IDs from anomaly detection.

### 6. Deterministic Story Engine (`storyTypes.ts`, `story.ts`)

- `generateCompanyStory(intelligence)`: Produces a headline, executive summary, coverage label, key limitations, and ordered `StoryInsight[]` entries. Every insight carries `evidenceKind`, `severity`, `periods`, `filingIds`, `issueIds`, `metrics`, and `limitation`. Zero hardcoded company names, IDs, or fabricated explanations.

### 7. UI Component & Evidence Architecture (`src/components/`, `src/hooks/`, `src/utils/`)

- `useCompanyLensData`: Loads `/data/filings.json` once, computes `intelligence`, `story`, and `rawOccurrences`, and exposes `loading | error | empty | ready` states plus `reload()`.
- `App.tsx`: Manages active section state across five views without a routing library, plus the global `SourceInspectorDrawer` target (`filingId` + optional `sourceIndex`).
- `AppShell.tsx`: Navy desktop sidebar, mobile slide-over nav drawer (using `useDialogA11y`), sticky header, horizontal tablet/mobile section strip, skip-to-main-content link, and dataset provenance footer.
- `OverviewView.tsx` & `StoryInsightsList.tsx`: Executive summary, KPI cards, compact charts, full narrative story with inline evidence chips, data-quality summary, and milestones.
- `FinancialsView.tsx`, `FinancialCharts.tsx`, `RevisedAccountsCard.tsx`: Recharts visualizations (`connectNulls={false}` on margin line, zero reference lines, YoY readable-scale toggle), 9-year accounts table, and original-vs-revised comparison card.
- `TimelineView.tsx`: Governance/capital summary, loan conflict panel, and filterable chronological timeline.
- `DataQualityView.tsx`: Summary KPIs, approved heuristic thresholds banner, severity/category filters, and issue cards.
- `SourceFilingsView.tsx` & `sourceExplorer.ts`: Expands consolidated records back to all raw occurrences (`buildSourceOccurrences`), filters via pure `filterSourceOccurrences`, and opens `SourceInspectorDrawer` for safe `<pre>` raw JSON inspection.
- `useDialogA11y.ts`: Shared Tab/Shift+Tab focus trap, Escape dismissal, focus restoration, and body scroll lock.

## Build & Code-Splitting Strategy

`vite.config.ts` uses a function-based `manualChunks` configuration so application code (`index`, `151.58 kB`) is separated from cached vendor bundles (`vendor-recharts`, `vendor-react`, `vendor-zod`, `vendor-icons`). Tailwind CSS v4 uses `@import "tailwindcss" source(none);` with explicit `@source` entries so markdown docs are excluded from CSS scanning.

## Testing Strategy

Vitest `4.1.12` runs 17 test files (`60` tests) in the `node` environment:
- **Integrity & smoke:** `smoke.test.ts`, `dataset.integration.test.ts`, `intelligence.integration.test.ts`
- **Pure domain unit tests:** `dates.test.ts`, `money.test.ts`, `financialYear.test.ts`, `deduplication.test.ts`, `pipeline.test.ts`, `reconciliation.test.ts`, `analytics.test.ts`, `loans.test.ts`, `anomalies.test.ts`, `corporateEvents.test.ts`, `story.test.ts`
- **UI-adjacent pure utilities:** `formatters.test.ts`, `sourceExplorer.test.ts`, `navigation.test.ts`

Tests assert independently calculated expected values and include synthetic fixtures to prove the domain logic is generic rather than hardcoded to the supplied dataset.

## Why This Architecture Fits the Assignment

- **Trustworthiness over flash:** Financial and legal audiences need auditability and exact traceability, not black-box summaries.
- **Zero-ops static deployment:** Client-side execution avoids backend latency, database cost, and external API key exposure.
- **High maintainability:** Pure domain modules with strict TypeScript unions make business rules readable, reviewable, and fast to test.
