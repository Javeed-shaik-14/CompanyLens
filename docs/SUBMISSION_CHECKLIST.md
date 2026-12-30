# Submission Checklist

> **Note:** Items below reflect previously communicated assignment requirements and remain pending comparison against the original FileSure assignment brief (not stored in this repository). No external URLs or links have been invented.

## Verified Links

- **Live Production Website:** [https://companylens-sigma.vercel.app](https://companylens-sigma.vercel.app)
- **GitHub Repository:** [https://github.com/Javeed-shaik-14/CompanyLens](https://github.com/Javeed-shaik-14/CompanyLens)

## Completed Technically (Phases 1–8.3)

- [x] Deterministic client-side web application (React 19, TypeScript 5.9, Vite 7, Tailwind CSS v4, Recharts 3, Lucide React, Zod 4).
- [x] Original `filings.json`, `public/data/filings.json`, and deployed `/data/filings.json` verified byte-for-byte (`BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`).
- [x] `60` automated tests passing across `17` Vitest files.
- [x] Clean `npx tsc -b`, clean `npm run lint`, successful code-split `npm run build`, and `0` `npm audit` vulnerabilities.
- [x] Favicon SVG created (`public/favicon.svg`) and linked in `index.html`; verified HTTP `200` on production.
- [x] `README.md`, `docs/ARCHITECTURE.md`, `docs/REQUIREMENTS_TRACEABILITY.md`, `docs/DECISIONS.md`, and `docs/DEVELOPMENT_LOG.md` updated.
- [x] Working-tree docs cleaned of unnecessary personal email addresses (note: historical Git commits remain unrewritten; exposure accepted by user in Phase 8.2).
- [x] **Dataset publishing permission confirmed** by user in Phase 8.2.
- [x] **Pushed to GitHub:** `https://github.com/Javeed-shaik-14/CompanyLens` (`main` at `e2af4a5` matching local `HEAD`).
- [x] **Deployed live website (Vercel):** `https://companylens-sigma.vercel.app` (Hobby plan, Node.js `24.x` LTS, HTTP `200` without login across `/`, `/favicon.svg`, `/data/filings.json`, and all 6 built JS/CSS assets).
- [x] **Manual production browser check (by project author):** Completed across all 5 sections, interactive controls, responsive layouts, evidence inspector, hard refresh, and Chrome console (`0` JavaScript errors; one non-blocking `[Violation] 'message' handler took 157ms` warning observed).
- [x] **Vercel build logs manually inspected (by project author):** Deployment succeeded with `0` reported vulnerabilities. Vercel's UI displayed a warning counter of `3`; observed warning categories in the logs included the broad `package.json` `engines.node` range (`^20.19.0 || >=22.12.0`), `npm warn Unknown env config "cache-dir".`, `npm warn deprecated eslint@9.39.5: This version is no longer supported.`, and an `npm install-scripts` warning concerning `esbuild@0.28.2` (`postinstall: node install.js`) not yet covered by `allowScripts`.

## Pending User Actions Before Final Submission

- [ ] **Compare with original assignment brief:** Verify every requirement in the official FileSure brief against [REQUIREMENTS_TRACEABILITY.md](REQUIREMENTS_TRACEABILITY.md).
- [ ] **Capture screenshots (optional for README):** Follow the screenshot checklist in the Phase 7 report if adding visuals to `README.md`.
- [ ] **Export AI chats:** Save full, unedited Markdown exports of all relevant AI conversations into [`ai-chats/`](../ai-chats/README.md) and review them for sensitive personal info.
- [ ] **Gather AI chat share links:** Collect shareable links to all relevant AI conversations.
- [ ] **Record demo video:** Record the screen-sharing walkthrough with camera enabled demonstrating the company story, charts, reconciliation, anomalies, and source inspector.
- [ ] **Submit deliverables:** Send the GitHub repository URL, live website URL (`https://companylens-sigma.vercel.app`), AI chat share links, `ai-chats/` exports, and demo video link to FileSure.
- [ ] **Decide on license (optional):** No software license file has been added yet; choose one only if desired.
