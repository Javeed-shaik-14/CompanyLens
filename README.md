# CompanyLens

**Corporate filing intelligence** — turning raw corporate filings into a clear, trustworthy company story.

CompanyLens is a client-side web application built for the FileSure take-home hiring assignment (*"A company's story"*). It transforms messy corporate filing records into an auditable, evidence-linked briefing that business owners, chartered accountants, and lawyers can understand within 60 seconds.

- **Live Production App:** [https://companylens-sigma.vercel.app](https://companylens-sigma.vercel.app) *(Vercel Hobby plan, Node.js `24.x` LTS, public access without login)*
- **Source Repository:** [https://github.com/Javeed-shaik-14/CompanyLens](https://github.com/Javeed-shaik-14/CompanyLens)

## Problem & Objective

Raw corporate filings mix incompatible monetary units (rupees, lakhs, crores), inconsistent date formats (`YYYY-MM-DD` and `DD/MM/YYYY`), duplicate records, revised annual statements, missing financial years, suspicious scale shifts, and out-of-order loan events. Reading raw JSON makes it easy to miss errors or double-count revenue.

CompanyLens solves this with a deterministic, zero-backend pipeline that validates every record, normalizes dates and currencies without losing precision, reconciles duplicates and revisions transparently, flags potential anomalies without silently altering source data, and links every narrative statement back to its original JSON evidence.

## Key Features

- **Executive Overview:** Company identity, latest reconciled KPIs (`₹11.25 Cr` revenue, `₹1.02 Cr` profit, `9.10%` margin, `8/9` financial-year coverage for the supplied dataset), compact revenue/profit charts, data-quality summary, key milestones, and a 13-insight evidence-backed company story.
- **Financial Performance:** Four interactive Recharts visualizations (Annual Revenue, Profit & Loss with zero baseline, Profit Margin with broken lines across missing years, and YoY Revenue Growth with an exact-linear vs. readable-scale toggle), a 9-year reconciled accounts table, and a side-by-side **Original vs. Revised Accounts Comparison** (`S1166` vs. `S1171`).
- **Company Timeline & Governance:** Filterable chronological timeline of all 18 unique events (traceable to all 19 raw occurrences), governance & capital observations (marking shareholder counts as latest observed rather than verified current), and a dedicated loan-event reconciliation panel.
- **Data Quality Intelligence:** Transparent breakdown of informational reconciliation events vs. heuristic data-quality warnings, severity and category filters, and visible approved heuristic thresholds.
- **Source Filings & Evidence Inspector:** Toggle between all **19 raw occurrences** and **18 unique canonical records**, search across raw JSON contents, filter by type/status, and open an accessible slide-over **Source Evidence Inspector** from any filing ID chip, table row, timeline event, insight, or issue.

## Technology Stack

- **UI:** React `19.3.1`, TypeScript `5.9.3`, Tailwind CSS `4.3.5` (`@tailwindcss/vite`), Lucide React `1.96.0`
- **Charts:** Recharts `3.11.3`
- **Validation:** Zod `4.6.7`
- **Build & Tooling:** Vite `7.3.8`, `@vitejs/plugin-react` `5.2.0`, ESLint `9.39.5`
- **Testing:** Vitest `4.1.12` (`node` environment)
- **Architecture:** Fully client-side — no backend, database, authentication, or external AI APIs

## Architecture

CompanyLens keeps all domain logic strictly framework-free inside `src/domain/`, enforced automatically by TypeScript project references (`tsconfig.node.json` compiles `tests/` against `src/domain/` with no DOM library).

```mermaid
flowchart LR
  JSON["/data/filings.json"] --> Loader["loadFilingsFromUrl<br/>(src/utils/loadFilings.ts)"]
  Loader --> Pipeline["parseAndProcessFilingsJson<br/>processFilingsDataset"]
  Pipeline --> Schemas["Zod v4 Validation<br/>(src/domain/schemas.ts)"]
  Schemas --> Norm["Strict Normalization<br/>dates · money · financialYear"]
  Norm --> Dedup["Deterministic Deduplication<br/>(src/domain/deduplication.ts)"]
  Dedup --> Intel["buildCompanyIntelligence<br/>reconciliation · analytics · loans<br/>corporateEvents · anomalies"]
  Intel --> Story["generateCompanyStory<br/>(src/domain/story.ts)"]
  Story --> Hook["useCompanyLensData<br/>(src/hooks/)"]
  Hook --> UI["React Views & Recharts<br/>Overview · Financials · Timeline<br/>Data Quality · Source Filings"]
  UI --> Drawer["SourceInspectorDrawer<br/>(all raw occurrences + JSON)"]
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for module-level responsibilities and function signatures.

## Data Processing & Normalization Methodology

1. **Validation (`schemas.ts`):** Distinguishes fatal dataset-level errors (malformed JSON, invalid root) from recoverable record-level errors. Invalid records are isolated with structured issues while valid records continue processing. Unknown keys are cloned into `extraFields` without mutating input.
2. **Date Normalization (`dates.ts`):** Accepts `YYYY-MM-DD` and Indian day-first `DD/MM/YYYY` only, strictly validating Gregorian calendar dates and leap years without `Date.parse` or timezone conversion. Slash dates with day and month `<= 12` are interpreted strictly as `DD/MM/YYYY` (never auto-switched to `MM/DD/YYYY`).
3. **Monetary Normalization (`money.ts`):** Converts approved aliases for INR (`× 1`), lakhs (`× 100,000`), and crores (`× 10,000,000`) using exact decimal-string power-of-10 scaling to avoid IEEE-754 multiplication drift (e.g., `1.15` lakhs yields exactly `115000`) without rounding away fractional values. Rejects unapproved/ambiguous units (`k`, `l`, `c`, `usd`, `million`).
4. **Financial-Year Normalization (`financialYear.ts`):** Uses Indian April–March financial years normalized to canonical `FY YYYY–YY` (en-dash). Enforces consecutive years (`endYear === startYear + 1`), including century rollover. Never infers reporting year from filing date.
5. **Deduplication & Sorting (`deduplication.ts`):** Groups valid normalized records by `id`. Equivalent normalized records consolidate deterministically while retaining all `sourceRefs`. Conflicting records sharing an `id` are all retained with `hasIdConflict: true` and an error issue. Sorted deterministically by `filed.iso` → `id` (code-unit order) → `sourceRef.index`.
6. **Reconciliation & Analytics (`reconciliation.ts`, `analytics.ts`):** Selects explicitly marked revisions (`/\brevised\b/i` in `note`) over originals without summing them or guessing by higher values. Retains superseded filings and computes exact revision deltas. Builds a continuous FY series with `null` for missing years and computes YoY growth strictly across consecutive years.

## Dataset Edge Cases & Epistemic Classification

Every statement in CompanyLens distinguishes between **reported facts**, **calculated metrics**, **rule-based heuristic warnings**, and **unresolved inconsistencies**:

| Edge Case | Classification | How CompanyLens Handles It |
| --- | --- | --- |
| **19 raw → 18 unique filings** | Reported fact / reconciliation | Raw occurrence count tracks unique `sourceRef.index` values (`19`); canonical unique list holds `18` records after consolidating `S1081`. |
| **Duplicate filing `S1081`** | Informational event | Raw index `#6` (`"29/10/2019"`) and index `#7` (`"2019-10-29"`) normalize to identical `FY 2018–19` accounts (`₹2,14,70,000` revenue, `₹18,20,000` profit). Consolidated into one canonical record while keeping both raw occurrences inspectable. |
| **Revised accounts `S1166` vs. `S1171`** | Rule-based reconciliation | `S1171` (`note: "Revised"`, `₹4,12,90,000` rev, `₹29,80,000` profit) is selected for `FY 2021–22`; original `S1166` (`₹4,02,90,000` rev, `₹31,50,000` profit) is preserved as superseded (`+₹10,00,000` rev, `-₹1,70,000` profit). |
| **Missing `FY 2020–21`** | Data-quality warning | Explicitly inserted in the 9-year series with `null` values (never `0`, never interpolated). `FY 2021–22` YoY growth is `null` rather than comparing nonconsecutive years. Coverage: `8/9` (`88.89%`). |
| **Suspicious scale `S1239` (`FY 2023–24`)** | Unresolved uncertainty / warning | Reported `8.91` lakhs (`₹8,91,000`) revenue and `0.77` lakhs (`₹77,000`) profit are preserved untouched — never silently converted to crores. Triggers `DQ-SCALE-S1239` (`71.6×` drop, `126.2×` rebound; margin stayed `8.64%`). `FY 2024–25` YoY growth remains `+12,521.77%` with an explicit distorted-baseline warning. |
| **Early-stage jump `FY 2017–18`** | Heuristic warning | `+423.91%` YoY exceeds the approved `+200%` default jump threshold; explicitly notes that early-stage expansion from a small Year 1 base (`₹18.40 L`) may be legitimate. |
| **Loan chronology conflict `S1190` / `S1102`** | Unresolved inconsistency | Repayment `S1190` (`2019-06-30`) predates registration `S1102` (`2020-01-20`) for `Sample Bank` (`₹1,20,00,000`). Both original dates are preserved; loan status stays `unresolved` and confirmed outstanding debt is `null`. |
| **Mixed date formats & units** | Normalization rule | Indian `DD/MM/YYYY` and ISO `YYYY-MM-DD` normalize to `YYYY-MM-DD`; rupees, lakhs, and crores normalize to exact INR while preserving original values and units in `MonetaryValue`. |
| **Indian currency formatting** | Presentation layer | Uses `en-IN` grouping for exact INR (`₹11,24,60,000`) and concise lakh/crore labels (`₹11.25 Cr`, `₹8.91 L`) in KPIs and axes, with exact INR in tooltips and drawers. |
| **Source-linked insights** | Auditability | Every story insight, chart point, table row, timeline event, and data-quality check links directly back to its underlying filing IDs and raw JSON via `SourceInspectorDrawer`. |

## Anomaly Detection Thresholds

Configured in `src/domain/anomalies.ts` (`DEFAULT_ANOMALY_THRESHOLDS`, status `'approved_default'`). These are **heuristic indicators only** — not proof of filing errors, fraud, or financial distress:

- `revenueDropWarningPct`: `-50%`
- `revenueJumpWarningPct`: `+200%`
- `scaleDiscrepancyRatio`: `10×` (flags single-year troughs/spikes on both sides)
- `minScaleComparisonRevenueInr`: `₹1,00,000`

## Responsive Design & Accessibility

- Responsive layout covering mobile (`320px`–`390px`), tablet (`768px`), small desktop (`1024px`), and desktop (`1440px`) with collapsible sidebar, mobile slide-over nav drawer, horizontal tab strip, and table scroll cues (`sm:hidden`).
- Reusable `useDialogA11y` hook providing Tab/Shift+Tab focus trapping, Escape dismissal, trigger focus restoration, and body scroll locking on both modal drawers.
- Skip-to-main-content link, visible `:focus-visible` outlines, `aria-current="page"`, `aria-pressed` filter states, `tabular-nums`, accessible `figure`/`figcaption` chart wrappers, safe raw JSON rendering in `<pre>`, and icon + text status badges (never relying on color alone).

## Local Setup & Commands

**Prerequisites:** Node.js `^20.19.0 || >=22.12.0` (verified locally on `v25.9.0`; Node 22/24 LTS recommended for long-term stability), npm `11.12.1` (or compatible).

```bash
npm install        # Install dependencies from package-lock.json
npm run dev        # Start local Vite dev server (http://localhost:5173/)
npm test           # Run Vitest unit & integration test suite once
npm run test:watch # Run Vitest in watch mode
npx tsc -b         # Strict TypeScript type-check (app + node configs)
npm run lint       # Run ESLint across src/, tests/, and config files
npm run build      # Type-check and build production bundle to dist/
npm run preview    # Preview the built production bundle locally
npm audit          # Check dependency security advisories
```

## Verification Summary (Current State)

- **`npm test`:** `17` test files passed, **`60` tests passed (`0` failed)**
- **`npx tsc -b`:** Exit code `0` (zero errors)
- **`npm run lint`:** Exit code `0` (zero errors, zero warnings)
- **`npm run build`:** Exit code `0` (code-split chunks: `index` `151.58 kB`, `vendor-react` `222.26 kB`, `vendor-recharts` `462.21 kB`, `vendor-zod` `87.11 kB`, `vendor-icons` `11.76 kB`)
- **`npm audit`:** `found 0 vulnerabilities`
- **Production deployment:** `https://companylens-sigma.vercel.app` returns HTTP `200` without authentication across `/`, `/favicon.svg`, `/data/filings.json`, and all 6 built JS/CSS assets (byte-for-byte match with local `dist/`).
- **Manual production browser check (by project author):** Verified across all five sections, interactive controls, responsive layouts, evidence inspector, hard refresh, and Chrome console (`0` JavaScript errors; one non-blocking performance warning: `[Violation] 'message' handler took 157ms`).
- **Source data integrity:** Local `filings.json`, `public/data/filings.json`, and deployed `https://companylens-sigma.vercel.app/data/filings.json` all match byte-for-byte with SHA-256 `BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`.

## Key Engineering Decisions & Docs

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Module architecture, data flow, and testing strategy
- [docs/REQUIREMENTS_TRACEABILITY.md](docs/REQUIREMENTS_TRACEABILITY.md) — Mapping of requirements to features, source files, and tests
- [docs/SUBMISSION_CHECKLIST.md](docs/SUBMISSION_CHECKLIST.md) — Completed checks and remaining assignment submission deliverables
- [docs/DECISIONS.md](docs/DECISIONS.md) — Full record of architectural, compatibility, security, and business-rule decisions
- [docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md) — Chronological log of actual commands, errors encountered, fixes, and verification results

## Known Limitations

- **Fictional static dataset:** Loads `/data/filings.json` client-side; no live registry integration, multi-company upload UI, or backend persistence.
- **Automated visual browser tests not executed:** Chrome remote debugging was unavailable in the local environment during QA; interactive production verification was performed manually by the project author in Chrome.
- **Non-blocking Chrome console warning:** Manual production testing by the project author observed `[Violation] 'message' handler took 157ms` (zero JavaScript errors).
- **Benign build & install warnings:** Local production builds emit two upstream Rollup `@__PURE__` comment-position notices in `node_modules/zod/v4/core/{util,regexes}.js`. Manual inspection of Vercel's production build logs (where Vercel's UI displayed a counter of `3` warnings; installation reported `0` vulnerabilities and deployment succeeded) observed four warning categories: broad `package.json` `engines.node` range (`^20.19.0 || >=22.12.0`), `npm warn Unknown env config "cache-dir".`, `npm warn deprecated eslint@9.39.5: This version is no longer supported.`, and an `npm install-scripts` warning concerning `esbuild@0.28.2` (`postinstall: node install.js`) not yet covered by `allowScripts`.
- **Retained tooling debt:** ESLint `9.39.5` is EOL upstream (passes with zero warnings/errors and zero audit vulnerabilities); local dev Node.js `v25.9.0` is non-LTS (production runs on Vercel Node.js `24.x` LTS).
- **No screenshots or AI chat exports committed yet:** Optional README screenshots and mandatory `ai-chats/` Markdown exports remain pending.

## Future Improvement Opportunities

- Add client-side JSON file upload so analysts can inspect arbitrary datasets conforming to the schema.
- Add automated Playwright end-to-end tests covering visual snapshots, keyboard focus traps, and `320px`–`1440px` layouts.
- Add CSV/PDF briefing export for offline review by CAs and lawyers.
- Upgrade ESLint to v10 alongside `eslint-plugin-react-hooks` v7 once ready to revisit lint tooling.
- Investigate the non-blocking `[Violation] 'message' handler took 157ms` Chrome warning if chart/dataset scale grows substantially.
