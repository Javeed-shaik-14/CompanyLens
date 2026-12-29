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

- **Decision:** Assert `filings.length === 19` exclusively inside `tests/smoke.test.ts`.
- **Reasoning:** Verifies the supplied fixture is intact without hardcoding dataset size assumptions into production domain logic.
