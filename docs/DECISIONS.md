# Architectural Decisions

This document records the actual architectural and tooling decisions made during Phase 2 initialization, along with their reasoning and observed trade-offs.

## 1. Client-Side Only Architecture

- **Decision:** Run all future parsing, validation, normalization, anomaly detection, and presentation strictly in the browser with no backend, database, authentication, or external AI APIs.
- **Reasoning:** The assignment dataset is static JSON (`filings.json`), and a deterministic client-side pipeline keeps results reproducible, auditable, zero-cost to host on Vercel, and free of external API nondeterminism or credential exposure.

## 2. Safe In-Place Initialization

- **Decision:** Initialize configuration files directly in the existing workspace root instead of running a template scaffolder that expects an empty directory or creating a nested `CompanyLens/` subfolder.
- **Reasoning:** `filings.json` already existed in the workspace root. Direct initialization protects the source file and keeps the repository layout clean.

## 3. Source Dataset Preservation & Public Serving

- **Decision:** Keep the original `filings.json` untouched at the workspace root and place an exact copy at `public/data/filings.json` for Vite static serving (`/data/filings.json`). Verify identity via SHA-256 hash both manually and in automated smoke tests.
- **Reasoning:** Corporate filing figures must remain traceable to the original supplied data without silent edits.
- **Verified SHA-256:** `BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`

## 4. Dependency Versions & Compatibility Adjustments

- **Decision:** Install approved major versions after inspecting actual npm registry `engines` and `peerDependencies` metadata, without `--force` or `--legacy-peer-deps`.
- **Key Compatibility Finding — `@vitejs/plugin-react`:** The latest release (`6.4.0`) declares a peer dependency on `vite: ^8.0.0`. Because Vite 7 (`7.3.8`) is approved for this project, `@vitejs/plugin-react` was pinned to `^5.2.0` (installed `5.2.0`), which supports `vite: ^4.2.0 || ^5.0.0 || ^6.0.0 || ^7.0.0 || ^8.0.0`.
- **Tailwind CSS v4 Integration:** Configured via `@tailwindcss/vite` (`4.3.5`) in `vite.config.ts` and `@import "tailwindcss";` in `src/index.css` instead of Tailwind v3 PostCSS/config scaffolding.
- **Installed Core Stack:** React `19.3.1`, React DOM `19.3.1`, TypeScript `5.9.3`, Vite `7.3.8`, Recharts `3.11.3`, Lucide React `1.96.0`, Zod `4.6.7`, Vitest `4.1.12` (upgraded from `3.2.7` during Phase 2 security remediation — see Section 7).

## 5. Separate `vitest.config.ts` with `node` Environment

- **Decision:** Isolate Vitest configuration in `vitest.config.ts` with `environment: 'node'` and `include: ['tests/**/*.test.ts']`, separate from `vite.config.ts`.
- **Reasoning:** Future domain logic (`src/domain/`) is planned to be pure TypeScript independent of React/DOM APIs. Using a Node environment keeps tests fast, enforces separation of concerns, and decouples Vitest's config types from Vite's plugin config in `vite.config.ts`. Retained unchanged when upgrading from Vitest `3.2.7` to `4.1.12`.

## 6. Node.js 25.9.0 Runtime Compatibility Note

- **Decision:** Retain the existing system Node.js `v25.9.0` without making system-wide changes.
- **Reasoning & Risk:** Every installed package declares engine compatibility covering `v25.9.0` (strictest requirement: `^20.19.0 || >=22.12.0` for Vite 7 and `@vitejs/plugin-react` 5). However, Node.js 25 is an odd-numbered non-LTS release line; for production builds and CI consistency, using an LTS release (Node 20.19+, 22.12+, or 24 LTS) is recommended whenever convenient.

## 7. Security Remediation & Retained Maintenance Limitations

### Vitest Upgrade (`3.2.7` → `4.1.12`)

- **Findings (before remediation):** `npm audit --json` reported **3 dev-only vulnerabilities** (1 moderate, 2 critical; **0** runtime vulnerabilities):
  - `@vitest/mocker <=4.1.11` (moderate, transitive): `GHSA-82fw-gwwq-j7x9` (Path Traversal / Arbitrary File Read via Redirect Mock, CWE-22, CVSS `5.9`) and `GHSA-qxg6-89mg-rqv8` (Code injection via unauthenticated manual mock registration, CWE-94/116/306, CVSS `4.7`).
  - `tinypool <=2.1.1` (critical, transitive): `GHSA-5gmw-xhrv-c9v3` (Prototype Pollution gadget in worker options → RCE, CWE-1321) and `GHSA-85c8-ppgw-ccpr` (Prototype Pollution gadget to RCE in `run()` options, CWE-94/1321).
  - `vitest 0.0.95 - 4.1.10` (critical, direct devDependency): affected via `@vitest/mocker`, `tinypool`, and `GHSA-82fw-gwwq-j7x9`.
- **Root Cause:** The initially approved `vitest@3.2.7` line depended on vulnerable versions of `@vitest/mocker` and `tinypool`; upstream fixes shipped only in Vitest 4 (`4.1.12`), which removed the `tinypool` dependency entirely and bumped `@vitest/mocker` to `4.1.12`.
- **Decision:** Perform a targeted exact upgrade via `npm install -D --save-exact vitest@4.1.12` (no `npm audit fix --force`, no `--legacy-peer-deps`, no overrides) after verifying compatibility (`engines.node: "^20.0.0 || ^22.0.0 || >=24.0.0"`, `peerDependencies.vite: "^6.0.0 || ^7.0.0 || ^8.0.0"`, optional `peerDependencies["@types/node"]: "^20.0.0 || ^22.0.0 || >=24.0.0"`). No changes were required in `vitest.config.ts` or `tests/smoke.test.ts`.
- **Verified Outcome:** `npm audit` and `npm audit --omit=dev` both exited `0` with `found 0 vulnerabilities`. All 4 smoke tests pass (`315ms`), lint passes with zero errors/warnings, production build succeeds, and both `filings.json` hashes are unchanged.

### Retained ESLint 9 Maintenance Limitation

- **Decision:** Retain `eslint@9.39.5`, `@eslint/js@9.39.5`, `eslint-plugin-react-hooks@5.2.0`, `eslint-plugin-react-refresh@0.5.8`, and `typescript-eslint@8.79.0` temporarily.
- **Limitation & Risk:** `npm install` warned that `eslint@9.39.5` is deprecated and no longer supported upstream. This is a low-severity maintenance limitation (no `npm audit` vulnerabilities; `npm run lint` passes with zero errors/warnings). `eslint-plugin-react-hooks@5.2.0` caps ESLint peer compatibility at `^9.0.0`; migrating to ESLint 10 would require also upgrading `eslint-plugin-react-hooks` (e.g. `7.1.1`) and re-verifying lint rules. Deferred intentionally to avoid unnecessary churn in Phase 2.

## 8. Strict TypeScript & Split TSConfigs

- **Decision:** Use TypeScript project references (`tsconfig.json` → `tsconfig.app.json` for `src/`, `tsconfig.node.json` for Vite/Vitest configs and `tests/`) with `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `erasableSyntaxOnly: true`, and `noFallthroughCasesInSwitch: true`.
- **Reasoning:** Separates browser DOM types from Node test/config types while catching mistakes early during `npm run build` (`tsc -b && vite build`).

## 9. Fixture-Specific Count Only in Tests

- **Decision:** Assert `filings.length === 19` exclusively inside `tests/smoke.test.ts` and `tests/dataset.integration.test.ts`.
- **Reasoning:** Verifies the supplied fixture is intact without hardcoding dataset size assumptions into production domain logic.

## 10. Phase 3 — Validation, Normalization & Deduplication Architecture

- **Framework-free domain layer (`src/domain/`):** Pure TypeScript modules (`types.ts`, `dates.ts`, `money.ts`, `financialYear.ts`, `schemas.ts`, `deduplication.ts`, `pipeline.ts`, `index.ts`) with zero React, DOM, or Node imports. TypeScript verifies this automatically because `tests/` (compiled under `tsconfig.node.json`, `lib: ["ES2023"]`, no DOM) imports `src/domain/index.ts`.
- **Separate I/O loader (`src/utils/loadFilings.ts`):** Browser `fetch` logic lives outside `src/domain/` and feeds raw text into `parseAndProcessFilingsJson`. Network errors, HTTP errors, and malformed JSON return structured fatal `PipelineResult` issues instead of throwing uncaught exceptions.
- **Zod v4 validation & unknown field preservation:** Root validation uses `z.looseObject` to distinguish fatal dataset errors from recoverable record-level errors. Invalid records are kept in `invalidRecords` with structured issues (record ID, source index, field path, code, message); valid records continue processing. Unknown keys on dataset root and filing records are cloned into `extraDatasetFields` and `extraFields` without mutating caller input.
- **Strict date normalization (`YYYY-MM-DD`):** Supports `YYYY-MM-DD` and Indian day-first `DD/MM/YYYY` (needed for `S1081`'s `"29/10/2019"`). Validates Gregorian calendar dates and leap years explicitly without `Date.parse` or timezone conversion. Ambiguous/unsupported formats (e.g. `MM-DD-YYYY`, `YYYY/MM/DD`, timestamps) are rejected rather than guessed.
- **Strict DD/MM/YYYY rule (approved):** Slash-separated dates with both components `<= 12` (e.g. `"03/04/2020"`) are interpreted strictly as Indian `DD/MM/YYYY`. The parser never switches automatically between `DD/MM/YYYY` and `MM/DD/YYYY`.
- **Exact monetary normalization (INR):** Converts INR (`inr`, `rupee`, `rupees`, `rs`, `rs.`, `₹` → × `1`), lakhs (`lakh`, `lakhs`, `lac`, `lacs` → × `100,000`), and crores (`crore`, `crores`, `cr`, `cr.` → × `10,000,000`) using decimal-string power-of-10 scaling to avoid IEEE-754 multiplication drift (e.g. `1.15` lakhs → exact `115000`) without rounding away fractional values. Rejects unapproved/ambiguous units (`k`, `l`, `c`, `usd`, `million`, empty). Preserves negative values only where semantically valid (`profit`), preserves zero, and preserves suspicious values untouched (`S1239`: `8.91` lakhs → `891000` INR, `0.77` lakhs → `77000` INR).
- **Financial-year normalization:** Indian April–March convention normalized to `"FY YYYY–YY"` (en-dash). Accepts `YYYY-YY` / `YYYY-YYYY` with optional `"FY"` prefix and hyphen/en-dash. Enforces `endYear === startYear + 1` (including century rollover `1999-00` → `FY 1999–00`). Required on `Accounts` and `Annual return`; nullable on event filings. Never inferred from filing date.
- **Deterministic deduplication & conflict retention:** Groups valid normalized records by `id`. Compares semantic normalized fields (ignoring presentation-only raw formats such as `"29/10/2019"` vs `"2019-10-29"` and `"1 lakh"` vs `"100000 rupees"`). Equivalent occurrences consolidate into the first occurrence by original source index while preserving all `sourceRefs` and emitting an `info` issue (`DUPLICATE_EQUIVALENT_CONSOLIDATED`). Conflicting records sharing an `id` are **all retained**, flagged `hasIdConflict: true`, and accompanied by an `error` issue (`DUPLICATE_ID_CONFLICT`) listing differing fields. Different IDs (including `S1166` and `S1171` for FY 2021–22) are never deduplicated.
- **Deterministic sort order:** `filed.iso` ascending → `id` ascending (code-unit order, locale-independent) → `sourceRef.index` ascending. Preserves chronological anomalies such as `S1190` (`Loan repaid`, `2019-06-30`) appearing before `S1102` (`Loan registered`, `2020-01-20`) for Phase 4/5 reconciliation.
- **No `any` or `enum`:** Uses string-literal unions and `as const` objects to satisfy `erasableSyntaxOnly: true` and strict TypeScript.

## 11. Phase 4 — Reconciliation, Analytics & Data-Quality Intelligence

- **Annual accounts reconciliation (`src/domain/reconciliation.ts`):**
  - Groups unique normalized `Accounts` filings by canonical financial year (`FY YYYY–YY`).
  - Counts raw `Accounts` occurrences by unique `sourceRef.index` (`Set<number>`) so conflicting same-ID records are never double-counted.
  - Selects explicitly marked revisions (`/\brevised\b/i` in `note`) over originals; never sums original and revised filings; never selects solely by higher revenue/profit or later date alone.
  - Retains superseded filings and computes `AccountRevisionDiff` (`revenueDeltaInr`, `profitDeltaInr`, `revenueDeltaPct`, `profitDeltaPct`).
  - Marks multiple unmarked filings, same-day competing revisions, or identifier-conflicting records as `unresolved` (`selected: null`) and emits `DQ-UNRESOLVED-*`.
- **Continuous FY series & formulas (`src/domain/analytics.ts`):**
  - Generates every consecutive financial year from earliest to latest reconciled period. Missing years remain explicitly present with `null` values (never zero-filled or interpolated).
  - `profitMarginPct = (profit / revenue) × 100` (`null` if missing or `revenue === 0`).
  - `yoyRevenueGrowthPct = ((current - previous) / previous) × 100` strictly across consecutive years (`prev.endYear === curr.startYear`); `null` across missing years or `previous <= 0`.
  - `yoyProfitGrowthPct`: calculated only when `previous > 0`; negative/zero profit baselines yield `null` plus an explicit `ProfitLossTransition` classification (`profit_to_loss`, `loss_to_profit`, `continued_profit`, `continued_loss`, and breakeven transitions).
  - Full IEEE-754 precision retained internally; rounding reserved strictly for presentation.
  - `revenueCagr`: `((last / first)^(1 / periods) - 1) × 100` when `>= 2` available years, `first > 0`, `last >= 0`, `periods >= 1`.
- **Approved anomaly detection thresholds (`src/domain/anomalies.ts`):**
  - Formally approved in Phase 4 finalization (`DEFAULT_ANOMALY_THRESHOLDS` updated to `status: 'approved_default'`), configurable per call (`status: 'custom_configured'` when overridden):
    - `revenueDropWarningPct`: `-50`
    - `revenueJumpWarningPct`: `200` *(limitation: early-stage growth from a small Year 1 base may be legitimate — e.g. `FY 2017–18` at `+423.91%` is retained as a warning with an explicit early-stage note, with zero dataset-specific exceptions or hardcoded filing IDs)*
    - `scaleDiscrepancyRatio`: `10` (flags single-year troughs/spikes exceeding `10×` on both sides)
    - `minScaleComparisonRevenueInr`: `100_000`
  - These thresholds are heuristic indicators only — not proof of incorrect reporting, fraud, or financial distress.
  - Suspicious reported values remain untouched and included in official metrics; adjacent YoY metrics using a suspicious baseline are explicitly tagged `growthDistortedBySuspiciousBase: true`.
  - Issues explicitly distinguish `data_quality_warning`, `informational_event`, and `unresolved_conflict` — never claiming fraud, insolvency, or noncompliance without evidence.
- **Accepted financial calculation verification:** `FY 2024–25` YoY revenue growth calculated from authoritative dataset values (`₹891,000` → `₹112,460,000`) is **`+12,521.77%`** (`12521.773288439956%`), formally accepted during Phase 4 finalization (replacing the `+12,522.90%` reference figure cited in the Phase 4 prompt).
- **Loan-event reconciliation (`src/domain/loans.ts`):**
  - Matches `Loan registered` and `Loan repaid` only on normalized lender name (trimmed, lowercase) + exact `inrValue`.
  - Unambiguous repayment predating registration is flagged `chronology_conflict` with original dates preserved and `outstandingBalanceInr: null` (never negative, never falsely asserting debt-free status).
  - Multiple candidates sharing lender + amount are marked `ambiguous` without guessing.
- **Corporate event intelligence (`src/domain/corporateEvents.ts`):**
  - Derives director changes, share allotments, and latest observed shareholder count strictly from filings. Latest observed shareholder count carries `verifiedCurrent: false`. Does not infer ownership percentages or current paid-up capital.
- **Two-pass orchestration (`src/domain/intelligence.ts`):**
  - Pass 1 computes base continuous series and exact YoY percentages; anomaly detection identifies suspicious years and issue links; Pass 2 rebuilds the series with `suspicious` flags and `growthDistortedBySuspiciousBase`, then computes `FinancialSummaryMetrics`.
- **Git identity & combined checkpoint commit:**
  - Repository-local `user.email` updated for the Project author (`git config --local`); global Git config (containing an earlier domain typo) and existing baseline commit `c7401a0` were left untouched.
  - Because Phase 3 and Phase 4 were left uncommitted together (pending email confirmation) and share `src/domain/index.ts`, `docs/DECISIONS.md`, and `docs/DEVELOPMENT_LOG.md`, they are committed as a single honestly described combined Phase 3–4 checkpoint commit rather than retroactively splitting integrated files into an unverified intermediate state.
- **Retained technical debt (deferred):** EOL ESLint `9.39.5` (passes with zero warnings/errors, no vulnerabilities), non-LTS Node.js `v25.9.0` (compatible with all installed packages), and Tailwind v4 auto-scanning markdown files (`10.55 kB` CSS vs `9.97 kB` before docs — addressed in Phase 5 below via `@source`).

## 12. Phase 5 — Company Story Engine & Dashboard Architecture

- **Deterministic story engine (`src/domain/storyTypes.ts`, `src/domain/story.ts`):**
  - Pure TypeScript consuming `CompanyIntelligence` only (zero React/DOM/AI/hardcoded dataset constants).
  - Tags every insight with `evidenceKind` (`reported_fact`, `calculated_metric`, `rule_based_observation`, or `unresolved_uncertainty`), `filingIds`, `issueIds`, `metrics`, and explicit `limitation` notes.
  - Identical inputs always yield identical story output; partial/empty datasets produce only evidence-supported statements.
- **No routing library added:** Five primary sections (`Overview`, `Financial Performance`, `Company Timeline`, `Data Quality`, `Source Filings`) use simple React state inside `App.tsx`, keeping dependencies unchanged.
- **Tailwind CSS v4 source scoping (`src/index.css`):** Changed `@import "tailwindcss";` to `@import "tailwindcss" source(none);` with `@source "../index.html";` and `@source "../src";` so Tailwind scans application source only and ignores markdown docs.
- **Visual design system:** Light slate canvas (`#f8fafc`), deep navy shell (`#0f1f3d`), teal primary accent (`teal-700`), emerald positive, rose negative, amber warning, neutral gray for unavailable/informational, system font stack (zero external font requests), `tabular-nums` alignment, and icon+text status badges (never color alone).
- **Honest charting rules (`src/components/financials/FinancialCharts.tsx`):**
  - `Profit Margin` line uses `connectNulls={false}` so missing `FY 2020–21` breaks the line.
  - `Revenue` and `Profit & Loss` bars preserve missing `FY 2020–21` as empty gaps (never zero) and highlight suspicious `FY 2023–24` (`S1239`) in amber.
  - `YoY Revenue Growth` defaults to exact linear scale (retaining `+12,521.77%` visibly) with an explicit toggle to hide distorted bars for readability without altering underlying values.
- **Full raw audit trail (`src/utils/sourceExplorer.ts`, `SourceInspectorDrawer.tsx`):** Expands consolidated records back to every raw occurrence (`19` total including both `S1081` occurrences `#6` `"29/10/2019"` and `#7` `"2019-10-29"`). Renders raw JSON inside `<pre>` text nodes (never HTML injection) with Escape-key dismissal and focus restoration.
- **Build warnings retained transparently:** Upstream `node_modules/zod/v4/core/{util,regexes}.js` emit Rollup `@__PURE__` comment position warnings, and the single JS chunk (`935.57 kB`, gzip `267.11 kB`) triggers Vite's `>500 kB` advisory. Code-splitting (`manualChunks`) deferred to Phase 6.

## 13. Phase 6 — Final Polish, Accessibility & Code Splitting

- **Reusable dialog accessibility (`src/hooks/useDialogA11y.ts`):** Added Tab/Shift+Tab focus trap, Escape dismissal, initial focus + trigger focus restoration, and body scroll locking without external dependencies. Applied to both `SourceInspectorDrawer` and `AppShell` mobile navigation drawer.
- **Formatting consistency (`src/domain/story.ts`):** Aligned story percentage formatting with Indian grouping (`+12,521.77%`), matching `src/utils/formatters.ts`.
- **Production code splitting (`vite.config.ts`):** Function-based `manualChunks` splits `vendor-recharts` (`462.21 kB`), `vendor-react` (`222.26 kB`), `vendor-zod` (`87.11 kB`), `vendor-icons` (`11.76 kB`), and application code `index` (`151.58 kB`). Eliminated both Vite's `>500 kB` warning and empty chunk warnings.
- **Pure filter extraction (`src/utils/sourceExplorer.ts`):** Extracted `filterSourceOccurrences` so search/category/status/mode filtering is directly unit-tested.
- **Mobile & ARIA refinements:** Added skip-to-main-content link, `aria-pressed` states on filter/toggle buttons, mobile horizontal table scroll cues (`sm:hidden`), `grid-cols-1 sm:grid-cols-2` drawer summary grid, `w-full sm:min-w-56` search input, and `break-all` safeguards for long IDs.
- **Upstream warnings retained:** Only the two benign `node_modules/zod/v4/core/{util,regexes}.js` Rollup `@__PURE__` comment notices remain.
