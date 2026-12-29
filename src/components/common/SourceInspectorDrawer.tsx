import { useRef } from 'react'
import { X } from 'lucide-react'
import type { DataQualityIssue, StoryInsight } from '../../domain/index.ts'
import { useDialogA11y } from '../../hooks/useDialogA11y.ts'
import { formatDisplayDate, formatExactInr } from '../../utils/formatters.ts'
import type { RawOccurrenceEntry } from '../../utils/sourceExplorer.ts'
import { StatusBadge } from './StatusBadge.tsx'

interface SourceInspectorDrawerProps {
  readonly occurrences: readonly RawOccurrenceEntry[]
  readonly activeFilingId: string | null
  readonly activeSourceIndex: number | null
  readonly issues: readonly DataQualityIssue[]
  readonly insights: readonly StoryInsight[]
  readonly onClose: () => void
  readonly onSelectOccurrence: (filingId: string, sourceIndex: number | null) => void
}

function statusBadgeFor(status: RawOccurrenceEntry['status']) {
  switch (status) {
    case 'canonical':
      return <StatusBadge label="Canonical" tone="positive" icon="check" />
    case 'duplicate_consolidated':
      return <StatusBadge label="Duplicate (consolidated)" tone="info" icon="info" />
    case 'superseded':
      return <StatusBadge label="Superseded" tone="warning" icon="revised" />
    case 'id_conflict':
      return <StatusBadge label="ID Conflict" tone="negative" icon="error" />
    case 'invalid':
      return <StatusBadge label="Invalid" tone="negative" icon="error" />
  }
}

export function SourceInspectorDrawer({
  occurrences,
  activeFilingId,
  activeSourceIndex,
  issues,
  insights,
  onClose,
  onSelectOccurrence,
}: SourceInspectorDrawerProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)

  const isOpen = activeFilingId !== null || activeSourceIndex !== null

  useDialogA11y(isOpen, dialogRef, onClose, closeButtonRef)

  if (!isOpen) return null

  const matchingOccurrences = occurrences.filter((occ) =>
    activeFilingId !== null ? occ.filingId === activeFilingId : occ.sourceIndex === activeSourceIndex,
  )

  const primary =
    (activeSourceIndex !== null
      ? matchingOccurrences.find((occ) => occ.sourceIndex === activeSourceIndex)
      : undefined) ?? matchingOccurrences[0]

  const relatedIssues = primary
    ? issues.filter((issue) => primary.relatedIssueIds.includes(issue.id))
    : []
  const relatedInsights = primary
    ? insights.filter((insight) => primary.relatedInsightIds.includes(insight.id))
    : []

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="source-inspector-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-wide text-teal-700 uppercase">
              Source Evidence Inspector
            </p>
            <h2
              id="source-inspector-title"
              className="mt-0.5 truncate text-lg font-semibold text-slate-900"
            >
              {primary ? `Filing ${primary.filingId}` : `Filing ${activeFilingId ?? ''}`}
            </h2>
            {primary ? (
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {statusBadgeFor(primary.status)}
                <span className="text-xs text-slate-500">
                  Raw index #{primary.sourceIndex} · {primary.form}
                </span>
              </div>
            ) : null}
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close source inspector"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {!primary ? (
            <p className="text-sm text-slate-600">
              No source record found for this reference.
            </p>
          ) : (
            <>
              {matchingOccurrences.length > 1 ? (
                <section aria-label="Duplicate raw occurrences">
                  <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    All raw occurrences ({matchingOccurrences.length})
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {matchingOccurrences.map((occ) => {
                      const selected = occ.sourceIndex === primary.sourceIndex
                      return (
                        <button
                          key={occ.sourceIndex}
                          type="button"
                          onClick={() => onSelectOccurrence(occ.filingId, occ.sourceIndex)}
                          className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            selected
                              ? 'border-teal-700 bg-teal-50 text-teal-900'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          Raw #{occ.sourceIndex} · {occ.originalDate}
                        </button>
                      )
                    })}
                  </div>
                </section>
              ) : null}

              <section>
                <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Normalized Summary
                </h3>
                <dl className="mt-2 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-slate-500">Filing ID</dt>
                    <dd className="font-mono font-medium text-slate-900">{primary.filingId}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Category</dt>
                    <dd className="font-medium text-slate-900">{primary.form}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Original Date</dt>
                    <dd className="font-mono text-slate-900">{primary.originalDate}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs text-slate-500">Normalized Date</dt>
                    <dd className="break-words font-mono text-slate-900">
                      {primary.normalizedDate ? `${primary.normalizedDate} (${formatDisplayDate(primary.normalizedDate)})` : 'Unavailable'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Financial Year</dt>
                    <dd className="text-slate-900">{primary.financialYear ?? 'Not period-bound'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Raw Source Index</dt>
                    <dd className="font-mono text-slate-900">{primary.sourceIndex}</dd>
                  </div>

                  {primary.normalized?.form === 'Accounts' ? (
                    <>
                      <div>
                        <dt className="text-xs text-slate-500">Normalized Revenue</dt>
                        <dd className="font-medium text-slate-900 tabular-nums">
                          {formatExactInr(primary.normalized.revenue.inrValue)}
                          <span className="ml-1 text-xs font-normal text-slate-500">
                            ({primary.normalized.revenue.originalValue} {primary.normalized.revenue.originalUnit})
                          </span>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Normalized Profit / Loss</dt>
                        <dd className={`font-medium tabular-nums ${primary.normalized.profit.inrValue < 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                          {formatExactInr(primary.normalized.profit.inrValue)}
                          <span className="ml-1 text-xs font-normal text-slate-500">
                            ({primary.normalized.profit.originalValue} {primary.normalized.profit.originalUnit})
                          </span>
                        </dd>
                      </div>
                    </>
                  ) : null}

                  {primary.normalized?.form === 'Loan registered' || primary.normalized?.form === 'Loan repaid' ? (
                    <>
                      <div>
                        <dt className="text-xs text-slate-500">Lender</dt>
                        <dd className="text-slate-900">{primary.normalized.lender}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Reported Amount</dt>
                        <dd className="font-medium text-slate-900 tabular-nums">
                          {formatExactInr(primary.normalized.amount.inrValue)}
                        </dd>
                      </div>
                    </>
                  ) : null}
                </dl>
              </section>

              <section>
                <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Original Raw JSON Record
                </h3>
                <pre className="mt-2 overflow-x-auto rounded-lg border border-slate-200 bg-navy-950 p-4 text-xs leading-relaxed text-slate-100">
                  {JSON.stringify(primary.raw, null, 2)}
                </pre>
              </section>

              {relatedIssues.length > 0 ? (
                <section>
                  <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Linked Data-Quality Checks ({relatedIssues.length})
                  </h3>
                  <ul className="mt-2 space-y-2">
                    {relatedIssues.map((issue) => (
                      <li
                        key={issue.id}
                        className="rounded-md border border-slate-200 bg-white p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-medium text-slate-900">{issue.title}</span>
                          <StatusBadge
                            label={issue.severity === 'info' ? 'Info' : 'Warning'}
                            tone={issue.severity === 'info' ? 'info' : 'warning'}
                            icon={issue.severity === 'info' ? 'info' : 'warning'}
                          />
                        </div>
                        <p className="mt-1 text-xs text-slate-600">{issue.explanation}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {relatedInsights.length > 0 ? (
                <section>
                  <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Linked Story Insights ({relatedInsights.length})
                  </h3>
                  <ul className="mt-2 space-y-2">
                    {relatedInsights.map((insight) => (
                      <li
                        key={insight.id}
                        className="rounded-md border border-slate-200 bg-slate-50 p-3"
                      >
                        <p className="text-sm font-medium text-slate-900">{insight.title}</p>
                        <p className="mt-1 text-xs text-slate-600">{insight.summary}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
