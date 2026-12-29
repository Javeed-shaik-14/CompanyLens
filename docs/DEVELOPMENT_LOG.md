# Development Log

This log records only actual actions executed, real issues encountered, and verified command outputs.

## Phase 2 — Project Initialization (2026-12-29)

### 1. Environment & Source Data Inspection

- Workspace: `C:\Users\javee\Documents\CompanyLens`
- Existing contents: `filings.json` (3,164 bytes) only. No existing Git repository.
- Tool versions verified:
  - Node.js: `v25.9.0` (non-LTS; noted in `docs/DECISIONS.md`)
  - npm: `11.12.1`
  - Git: `git version 2.53.0.windows.2`
- Source dataset SHA-256 (`filings.json`):
  - `BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`

### 2. Dependency Compatibility Check

- Initial `npm view` command ran inside the sandbox and timed out/stalled due to no network access; cancelled and re-run with network access.
- Inspected registry `version`, `engines`, and `peerDependencies` for approved packages.
- Finding: `@vitejs/plugin-react` latest (`6.4.0`) requires `vite: ^8.0.0`, which conflicts with the approved Vite 7 line. Selected `@vitejs/plugin-react@^5.2.0` (`peerDependencies.vite: ^4.2.0 || ^5.0.0 || ^6.0.0 || ^7.0.0 || ^8.0.0`).
- Finding: `@tailwindcss/vite` `4.1.11+` supports Vite 7 (`4.3.5` supports `^5.2.0 || ^6 || ^7 || ^8`).
- Finding: `vitest@3.2.7` internal `vite` range is `^5.0.0 || ^6.0.0 || ^7.0.0-0`, matching Vite 7.
- All packages declare Node.js engine support compatible with `v25.9.0`.

### 3. Folder Structure & Dataset Copy

- Created required directories:
  - `public/data/`, `src/domain/`, `src/components/common/`, `src/components/overview/`, `src/components/financials/`, `src/components/timeline/`, `src/components/data-quality/`, `src/hooks/`, `src/utils/`, `tests/`, `docs/`, `ai-chats/`.
- Copied `filings.json` to `public/data/filings.json` without modifying the original.
- Verified matching SHA-256 hashes:
  - Original: `BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`
  - Copy: `BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`

### 4. Configuration, Starter UI & Package Installation

- Created `package.json`, `vite.config.ts`, `vitest.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `eslint.config.js`, `.gitignore`.
- Created `index.html`, `src/index.css` (`@import "tailwindcss";`), `src/vite-env.d.ts`, `src/main.tsx`, `src/App.tsx` (minimal starter interface with one Lucide icon: `FileSearch`).
- Created `tests/smoke.test.ts` (4 tests checking Vitest Node runtime, JSON parsing, 19-filing fixture count, and byte/SHA-256 parity with `public/data/filings.json`).
- Installed runtime dependencies (`react`, `react-dom`, `recharts`, `lucide-react`, `zod`):
  - Exit code `0`, added 43 packages, `found 0 vulnerabilities`.
- Installed dev dependencies (`typescript`, `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `@types/react`, `@types/react-dom`, `@types/node`, `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `globals`):
  - Exit code `0`, added 223 packages, no peer conflicts, no `--force` or `--legacy-peer-deps` used.
  - Real warning observed: `npm warn deprecated eslint@9.39.5: This version is no longer supported. Please see https://eslint.org/version-support for other options.`
  - Real audit summary observed: `3 vulnerabilities (1 moderate, 2 critical)`.
- Inspected `npm audit --omit=optional`:
  - All 3 advisories are inside dev-only transitive dependencies of `vitest@3.2.7`: `@vitest/mocker <=4.1.11` (moderate) and `tinypool <=2.1.1` (critical). Remediation requires a breaking upgrade to `vitest@4.1.12`. Left untouched pending user approval.

### 5. Verification Results

- `npm ls --depth=0`: exited `0`, clean top-level tree (no peer/missing/invalid errors).
- `npm test`: exited `0`, `1 passed (1)` test file, `4 passed (4)` tests in `1.01s`.
- `npm run lint`: exited `0`, zero errors and zero warnings.
- `npm run build` (`tsc -b && vite build`): exited `0`, built in `3.66s`:
  - `dist/index.html` — `0.60 kB` (gzip `0.38 kB`)
  - `dist/assets/index-CfFI8Mkl.css` — `9.97 kB` (gzip `2.80 kB`)
  - `dist/assets/index-DsvMNJbG.js` — `227.41 kB` (gzip `71.49 kB`)

### 6. Git & Dev Server Verification

- Initialized Git repository on branch `main` (`git init`). No commit, push, or Vercel deployment was created.
- Started Vite dev server via `npm run dev -- --port 5173 --strictPort`:
  - `VITE v7.3.8 ready in 543 ms`
  - Local URL: `http://localhost:5173/`
- Attempted visual browser inspection via Chrome DevTools subagent:
  - **Blocked / unavailable:** `Could not find DevToolsActivePort for chrome at C:\Users\javee\AppData\Local\Google\Chrome\User Data\DevToolsActivePort (ENOENT: no such file or directory)`. Visual rendering in Chrome could not be inspected automatically because remote debugging is not enabled in Chrome.
- Verified live HTTP responses from the running dev server via Node `fetch`:
  - `http://localhost:5173/`: HTTP `200`, `Content-Type: text/html`, contains `CompanyLens`.
  - `http://localhost:5173/data/filings.json`: HTTP `200`, `Content-Type: application/json`, `3164` bytes, SHA-256 `BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`, company `"Tarangini Packaging Private Limited"`, `19` filings.
- User manually opened `http://localhost:5173/` and confirmed the starter page renders correctly.

## Phase 2 — Security Remediation (2026-12-29)

### 1. Pre-Upgrade Compatibility Check

- Inspected `vitest@4.1.12` metadata via `npm view`:
  - `engines.node`: `^20.0.0 || ^22.0.0 || >=24.0.0` (compatible with Node `v25.9.0`)
  - Required `peerDependencies.vite`: `^6.0.0 || ^7.0.0 || ^8.0.0` (compatible with Vite `7.3.8`)
  - Optional `peerDependencies["@types/node"]`: `^20.0.0 || ^22.0.0 || >=24.0.0` (compatible with `@types/node@22.20.8`)
  - Removed `tinypool` dependency; pinned `@vitest/mocker` to `4.1.12`.
- Verified `vitest.config.ts` required no changes.

### 2. Targeted Upgrade & Lockfile Review

- Ran `npm install -D --save-exact vitest@4.1.12` (exit code `0`, `added 1 package, removed 10 packages, changed 13 packages, and audited 264 packages in 10s`, `found 0 vulnerabilities`).
- No `--force`, `--legacy-peer-deps`, `npm audit fix --force`, or overrides used.
- `package.json` diff: `dependencies` unchanged; `devDependencies` changed only `vitest` (`"^3.2.7"` → `"4.1.12"`).
- `package-lock.json` diff:
  - Added (1): `obug@2.2.1`
  - Removed (10): `cac@6.7.14`, `check-error@2.1.3`, `deep-eql@5.0.2`, `loupe@3.2.1`, `pathval@2.0.1`, `strip-literal@3.1.0`, `strip-literal/node_modules/js-tokens@9.0.1`, `tinypool@1.1.1`, `tinyspy@4.0.6`, `vite-node@3.2.4`
  - Changed (13): `vitest` + `@vitest/{expect,mocker,pretty-format,runner,snapshot,spy,utils}` (`3.2.7` → `4.1.12`), `chai` (`5.3.3` → `6.3.0`), `es-module-lexer` (`1.7.0` → `2.3.2`), `std-env` (`3.10.0` → `4.3.0`), `tinyexec` (`0.3.2` → `1.6.0`), `tinyrainbow` (`2.0.0` → `3.2.1`)

### 3. Post-Remediation Verification Results

- `npm ls --depth=0`: exit `0` (`vitest@4.1.12`; all other top-level versions unchanged).
- `npm test`: exit `0` (`Test Files: 1 passed (1)`, `Tests: 4 passed (4)`, duration `315ms`).
- `npm run lint`: exit `0` (zero errors, zero warnings).
- `npm run build` (`tsc -b && vite build`): exit `0`, built in `3.90s`:
  - `dist/index.html` — `0.60 kB` (gzip `0.38 kB`)
  - `dist/assets/index-t42jXWDn.css` — `10.49 kB` (gzip `2.89 kB`)
  - `dist/assets/index-B0bpyU-o.js` — `227.41 kB` (gzip `71.49 kB`)
- `npm audit`: exit `0`, `found 0 vulnerabilities`.
- `npm audit --omit=dev`: exit `0`, `found 0 vulnerabilities`.
- `git status --short`: exit `0` (repository initialized on `main`, no commits created; all project files untracked).
- SHA-256 verification: both `filings.json` and `public/data/filings.json` remain `BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`.
- Dev server HTTP check (exit `0`):
  - `http://localhost:5173/` → HTTP `200`, `text/html`, contains `CompanyLens`.
  - `http://localhost:5173/data/filings.json` → HTTP `200`, `application/json`, `3164` bytes, SHA-256 `BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`, company `"Tarangini Packaging Private Limited"`, `19` filings.
