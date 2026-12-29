import { AlertCircle, Database, RefreshCw } from 'lucide-react'
import type { ProcessingIssue } from '../../domain/index.ts'

export function LoadingStateView() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-slate-50 px-6"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 text-center shadow-sm">
        <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-teal-700" />
        <h1 className="text-base font-semibold text-slate-900">
          Loading corporate filings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Validating schema, normalizing currencies, and reconciling annual records.
        </p>
      </div>
    </div>
  )
}

interface ErrorStateViewProps {
  readonly issues: readonly ProcessingIssue[]
  readonly onRetry: () => void
}

export function ErrorStateView({ issues, onRetry }: ErrorStateViewProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12">
      <section
        className="w-full max-w-lg rounded-lg border border-rose-200 bg-white p-6 shadow-sm"
        role="alert"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-semibold text-slate-900">
              Unable to load dataset
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              The filings source could not be loaded or validated. No placeholder metrics are displayed.
            </p>
            <ul className="mt-4 space-y-2">
              {issues.map((issue, idx) => (
                <li
                  key={`${issue.code}-${idx}`}
                  className="rounded border border-rose-100 bg-rose-50 px-3 py-2 text-xs text-rose-900"
                >
                  <span className="font-mono font-semibold">{issue.code}:</span>{' '}
                  {issue.message}
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={onRetry}
              className="mt-5 inline-flex items-center gap-2 rounded-md bg-navy-900 px-4 py-2 text-sm font-medium text-white hover:bg-navy-800"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry loading
            </button>
          </div>
        </div>
      </section>
    </main>
  )
}

interface EmptyStateViewProps {
  readonly company: string
  readonly onRetry: () => void
}

export function EmptyStateView({ company, onRetry }: EmptyStateViewProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12">
      <section className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-6 text-center shadow-sm">
        <Database className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
        <h1 className="mt-3 text-lg font-semibold text-slate-900">
          No filings available for {company}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          The dataset parsed cleanly, but contains zero corporate filing records.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Reload dataset
        </button>
      </section>
    </main>
  )
}
