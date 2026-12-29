# Submission Checklist

> **Note:** Items below reflect previously communicated assignment requirements and remain pending comparison against the original FileSure assignment brief (not stored in this repository). No external URLs or links have been invented.

## Completed Technically (Phases 1–8.1)

- [x] Deterministic client-side web application (React 19, TypeScript 5.9, Vite 7, Tailwind CSS v4, Recharts 3, Lucide React, Zod 4).
- [x] Original `filings.json` and `public/data/filings.json` preserved byte-for-byte (`BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`).
- [x] `60` automated tests passing across `17` Vitest files.
- [x] Clean `npx tsc -b`, clean `npm run lint`, successful code-split `npm run build`, and `0` `npm audit` vulnerabilities.
- [x] Favicon SVG created (`public/favicon.svg`) and linked in `index.html`.
- [x] `README.md`, `docs/ARCHITECTURE.md`, `docs/REQUIREMENTS_TRACEABILITY.md`, `docs/DECISIONS.md`, and `docs/DEVELOPMENT_LOG.md` updated.
- [x] Working-tree docs cleaned of unnecessary personal email addresses (note: historical Git commits remain unrewritten).

## Pending User Actions Before Final Submission

- [ ] **Compare with original assignment brief:** Verify every requirement in the official FileSure brief against [REQUIREMENTS_TRACEABILITY.md](REQUIREMENTS_TRACEABILITY.md).
- [ ] **Verify dataset publishing permission:** Confirm whether `filings.json` may be included in a public GitHub repository.
- [ ] **Push to GitHub:** Create a GitHub repository, add the remote, and push the verified local `main` branch.
- [ ] **Deploy live website (Vercel):** Deploy the built app so it is publicly accessible without login; verify `/data/filings.json` and `/favicon.svg` return HTTP `200` on the deployed URL.
- [ ] **Manual final browser check:** Hard-refresh the deployed URL and verify all 5 sections, Recharts tooltips, `S1081` duplicate drawer, `Escape` focus trap, zero console errors, and mobile (`320px`/`390px`) layout.
- [ ] **Capture screenshots (optional for README):** Follow the screenshot checklist in the Phase 7 report if adding visuals to `README.md`.
- [ ] **Export AI chats:** Save full, unedited Markdown exports of all relevant AI conversations into [`ai-chats/`](../ai-chats/README.md) and review them for sensitive personal info.
- [ ] **Gather AI chat share links:** Collect shareable links to all relevant AI conversations.
- [ ] **Record demo video:** Record the screen-sharing walkthrough with camera enabled demonstrating the company story, charts, reconciliation, anomalies, and source inspector.
- [ ] **Submit deliverables:** Send the GitHub repository URL, live website URL, AI chat share links, `ai-chats/` exports, and demo video link to FileSure.
- [ ] **Decide on license (optional):** No software license file has been added yet; choose one only if desired.
