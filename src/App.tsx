import { FileSearch } from 'lucide-react'

export function App() {
  return (
    <main className="min-h-screen bg-slate-50 px-6 py-16 flex items-center justify-center">
      <section className="w-full max-w-xl rounded-2xl border border-violet-200/70 bg-white p-8 sm:p-10 shadow-sm">
        <div className="mb-6 flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700 ring-1 ring-inset ring-violet-200">
            <FileSearch className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              CompanyLens
            </h1>
            <p className="text-sm font-medium text-violet-700">
              Corporate filing intelligence
            </p>
          </div>
        </div>

        <p className="text-base leading-relaxed text-slate-600">
          Turning corporate filings into a clear, trustworthy company story.
        </p>

        <div className="mt-8 border-t border-slate-100 pt-5">
          <span className="inline-flex items-center rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-medium text-violet-700">
            Phase 2 — Project initialization
          </span>
        </div>
      </section>
    </main>
  )
}

export default App
