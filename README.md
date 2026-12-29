# CompanyLens

**Corporate filing intelligence** — Turning corporate filings into a clear, trustworthy company story.

CompanyLens is a client-side web application built for the FileSure take-home assignment (*"A company's story"*). It aims to transform raw corporate filings into a structured, verifiable narrative that business owners, chartered accountants, and lawyers can read within 60 seconds.

> **Current Status:** Phase 2 — Project initialization only. Financial processing, anomaly detection, story generation, charts, and dashboard views have not been implemented yet.

## Tech Stack

- **UI:** React 19 (`19.3.1`), TypeScript (`5.9.3`), Tailwind CSS v4 (`4.3.5` via `@tailwindcss/vite`), Lucide React (`1.96.0`)
- **Build & Tooling:** Vite 7 (`7.3.8`), `@vitejs/plugin-react` (`5.2.0`), ESLint 9 (`9.39.5`)
- **Planned Domain & Visualization Libraries (installed, not yet wired):** Zod 4 (`4.6.7`), Recharts 3 (`3.11.3`)
- **Testing:** Vitest 4 (`4.1.12`) in a `node` environment
- **Architecture:** Fully client-side (no backend, database, auth, or external AI APIs)
- **Deployment Target:** Vercel (planned)

## Prerequisites

- Node.js `^20.19.0 || >=22.12.0` (verified locally on `v25.9.0`; LTS releases 20/22/24 are recommended for long-term stability — see [docs/DECISIONS.md](docs/DECISIONS.md))
- npm `11.12.1` (or compatible)

## Commands

```bash
npm install        # Install dependencies using package-lock.json
npm run dev        # Start the local Vite development server
npm test           # Run Vitest unit/smoke tests once
npm run test:watch # Run Vitest in watch mode
npm run lint       # Run ESLint across src/, tests/, and config files
npm run build      # Type-check with tsc -b and build production bundle to dist/
npm run preview    # Preview the production build locally
```

## Project Structure

```text
CompanyLens/
├── filings.json              # Original untouched source dataset
├── public/
│   └── data/
│       └── filings.json      # Unchanged copy served by Vite at /data/filings.json
├── src/
│   ├── components/
│   │   ├── common/
│   │   ├── data-quality/
│   │   ├── financials/
│   │   ├── overview/
│   │   └── timeline/
│   ├── domain/               # Future pure TypeScript domain logic (framework-free)
│   ├── hooks/
│   ├── utils/
│   ├── App.tsx               # Phase 2 minimal starter interface
│   ├── index.css             # Tailwind v4 CSS entry (@import "tailwindcss")
│   ├── main.tsx              # React entry point
│   └── vite-env.d.ts
├── tests/
│   └── smoke.test.ts         # Phase 2 smoke & dataset integrity tests
├── docs/
│   ├── DECISIONS.md          # Architectural & tooling decisions
│   └── DEVELOPMENT_LOG.md    # Chronological record of actual actions & results
└── ai-chats/                 # Reserved for mandatory AI chat submission exports
```

## Source Data Integrity

The original `filings.json` in the workspace root is preserved verbatim and must never be modified or overwritten. `public/data/filings.json` is an exact byte-for-byte copy verified by SHA-256 hash:

`BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`

See [docs/DECISIONS.md](docs/DECISIONS.md) and [docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md) for details.
