import { useMemo, useState } from 'react'
import { AlertTriangle, FileText, Info, SlidersHorizontal } from 'lucide-react'
import type {
  CompanyIntelligence,
  DataQualityCategory,
  IssueSeverity,
} from '../../domain/index.ts'
import { formatExactInr } from '../../utils/formatters.ts'
import { MetricCard } from '../common/MetricCard.tsx'
import { StatusBadge } from '../common/StatusBadge.tsx'

interface DataQualityViewProps {
  readonly intelligence: CompanyIntelligence
  readonly onInspectFiling: (filingId: string) => void
}

const CATEGORY_LABEL: Record<DataQualityCategory, string> = {
  missing_period: 'Missing period',
  duplicate_filing: 'Duplicate consolidated',
  revised_accounts: 'Revised accounts',
  id_conflict: 'ID conflict',
  unreconciled_accounts: 'Unresolved accounts',
  revenue_anomaly: 'Revenue anomaly',
  scale_inconsistency: 'Scale inconsistency',
  loan_chronology: 'Loan chronology',
  loan_unmatched: 'Loan unmatched',
  loan_ambiguous: 'Loan ambiguous',
  validation_issue: 'Validation issue',
}

export function DataQualityView({
  intelligence,
  onInspectFiling,
}: DataQualityViewProps) {
  const [severityFilter, setSeverityFilter] = useState<'all' | IssueSeverity>('all')
  const [categoryFilter, setCategoryFilter] = useState<'all' | DataQualityCategory>('all')

  const { dataQualityIssues, anomalyThresholds } = intelligence

  const { warningCount, errorCount, infoCount } = useMemo(() => {
    let warnings = 0
    let errors = 0
    let info = 0
    for (const issue of dataQualityIssues) {
      if (issue.severity === 'warning') warnings += 1
      else if (issue.severity === 'error' || issue.severity === 'fatal') errors += 1
      else info += 1
    }
    return { warningCount: warnings, errorCount: errors, infoCount: info }
  }, [dataQualityIssues])

  const categories = useMemo(
    () => Array.from(new Set(dataQualityIssues.map((i) => i.category))),
    [dataQualityIssues],
  )

  const filteredIssues = useMemo(
    () =>
      dataQualityIssues.filter((issue) => {
        if (severityFilter !== 'all' && issue.severity !== severityFilter) return false
        if (categoryFilter !== 'all' && issue.category !== categoryFilter) return false
        return true
      }),
    [dataQualityIssues, severityFilter, categoryFilter],
  )

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold tracking-wide text-teal-700 uppercase">
          Data Quality Intelligence
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy-900">
          Reconciliation Checks, Warnings & Heuristic Thresholds
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Informational reconciliation events are separated from data-quality warnings. No arbitrary financial health score is applied.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total Checks Flagged"
          value={String(dataQualityIssues.length)}
          subtext="Across validation, reconciliation & rules"
        />
        <MetricCard
          label="Warnings"
          value={String(warningCount)}
          valueTone={warningCount > 0 ? 'default' : 'muted'}
          badge={warningCount > 0 ? <StatusBadge label="Verify source" tone="warning" icon="warning" /> : undefined}
        />
        <MetricCard
          label="Informational Events"
          value={String(infoCount)}
          badge={<StatusBadge label="Routine reconciliation" tone="info" icon="info" />}
        />
        <MetricCard
          label="Errors / Conflicts"
          value={String(errorCount)}
          valueTone={errorCount > 0 ? 'negative' : 'positive'}
          badge={
            errorCount === 0 ? (
              <StatusBadge label="No hard conflicts" tone="positive" icon="check" />
            ) : (
              <StatusBadge label="Action required" tone="negative" icon="error" />
            )
          }
        />
      </section>

      {/* Transparent Heuristic Threshold Notice */}
      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900">
              Configured Heuristic Anomaly Thresholds
            </h2>
          </div>
          <StatusBadge
            label={anomalyThresholds.status === 'approved_default' ? 'Approved defaults' : 'Custom'}
            tone="accent"
          />
        </div>
        <p className="mt-1.5 text-xs text-slate-600">
          These thresholds are heuristic indicators designed to surface records worth checking — they are <strong>not</strong> proof of incorrect reporting, fraud, or financial distress.
        </p>
        <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4 tabular-nums">
          <div className="rounded border border-slate-100 bg-slate-50 px-3 py-2">
            <span className="text-slate-500">Revenue drop warning:</span>{' '}
            <strong className="text-slate-900">{anomalyThresholds.revenueDropWarningPct}%</strong>
          </div>
          <div className="rounded border border-slate-100 bg-slate-50 px-3 py-2">
            <span className="text-slate-500">Revenue jump warning:</span>{' '}
            <strong className="text-slate-900">+{anomalyThresholds.revenueJumpWarningPct}%</strong>
          </div>
          <div className="rounded border border-slate-100 bg-slate-50 px-3 py-2">
            <span className="text-slate-500">Scale discrepancy ratio:</span>{' '}
            <strong className="text-slate-900">{anomalyThresholds.scaleDiscrepancyRatio}×</strong>
          </div>
          <div className="rounded border border-slate-100 bg-slate-50 px-3 py-2">
            <span className="text-slate-500">Min comparison base:</span>{' '}
            <strong className="text-slate-900">
              {formatExactInr(anomalyThresholds.minScaleComparisonRevenueInr)}
            </strong>
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter issues by severity">
          <span className="mr-1 text-xs font-medium text-slate-500">Severity:</span>
          {(['all', 'warning', 'info', 'error'] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              aria-pressed={severityFilter === sev}
              onClick={() => setSeverityFilter(sev)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium capitalize ${
                severityFilter === sev
                  ? 'border-navy-900 bg-navy-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-600">
          <span>Category:</span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | DataQualityCategory)}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800"
          >
            <option value="all">All categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABEL[cat]}
              </option>
            ))}
          </select>
        </label>
      </section>

      {/* Issue Cards */}
      <div className="space-y-3">
        {filteredIssues.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
            No data-quality items match the selected filters.
          </div>
        ) : (
          filteredIssues.map((issue) => {
            const isInfo = issue.severity === 'info'
            return (
              <article
                key={issue.id}
                className={`rounded-lg border p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${
                  isInfo
                    ? 'border-slate-200 bg-white'
                    : issue.severity === 'error' || issue.severity === 'fatal'
                      ? 'border-rose-200 bg-rose-50/30'
                      : 'border-amber-200 bg-amber-50/30'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    {isInfo ? (
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                    )}
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">
                        {issue.title}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <StatusBadge
                          label={isInfo ? 'Informational' : issue.severity}
                          tone={isInfo ? 'info' : issue.severity === 'warning' ? 'warning' : 'negative'}
                          icon={isInfo ? 'info' : issue.severity === 'warning' ? 'warning' : 'error'}
                        />
                        <StatusBadge label={CATEGORY_LABEL[issue.category]} tone="neutral" />
                        {issue.affectedPeriod ? (
                          <StatusBadge label={issue.affectedPeriod} tone="neutral" />
                        ) : null}
                        <span className="break-all font-mono text-[11px] text-slate-400">
                          {issue.id}
                        </span>
                      </div>
                    </div>
                  </div>

                  {issue.sourceFilingIds.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {issue.sourceFilingIds.map((fid) => (
                        <button
                          key={`${issue.id}-${fid}`}
                          type="button"
                          onClick={() => onInspectFiling(fid)}
                          className="inline-flex items-center gap-1 rounded border border-teal-200 bg-teal-50 px-2 py-1 font-mono text-xs font-medium text-teal-800 hover:bg-teal-100"
                        >
                          <FileText className="h-3 w-3" aria-hidden="true" />
                          {fid}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                <p className="mt-3 text-sm leading-relaxed text-slate-700">
                  {issue.explanation}
                </p>

                <dl className="mt-3 grid gap-2 border-t border-slate-200/70 pt-3 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="font-semibold text-slate-600">Rule / Heuristic</dt>
                    <dd className="mt-0.5 text-slate-600">{issue.rule}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-slate-600">Recommended Interpretation</dt>
                    <dd className="mt-0.5 text-slate-600">{issue.recommendedInterpretation}</dd>
                  </div>
                </dl>
              </article>
            )
          })
        )}
      </div>
    </div>
  )
}
