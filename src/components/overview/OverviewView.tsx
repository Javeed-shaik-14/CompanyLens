import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  FileText,
  Percent,
  ShieldAlert,
  TrendingUp,
  Users,
} from 'lucide-react'
import type { CompanyIntelligence, CompanyStory } from '../../domain/index.ts'
import {
  formatCompactInr,
  formatDisplayDate,
  formatExactInr,
  formatPct,
} from '../../utils/formatters.ts'
import type { NavSection } from '../common/navigationTypes.ts'
import { MetricCard } from '../common/MetricCard.tsx'
import { StatusBadge } from '../common/StatusBadge.tsx'
import { CompactRevenueProfitCharts } from '../financials/FinancialCharts.tsx'
import { StoryInsightsList } from './StoryInsightsList.tsx'

interface OverviewViewProps {
  readonly intelligence: CompanyIntelligence
  readonly story: CompanyStory
  readonly onNavigate: (section: NavSection) => void
  readonly onInspectFiling: (filingId: string) => void
}

export function OverviewView({
  intelligence,
  story,
  onNavigate,
  onInspectFiling,
}: OverviewViewProps) {
  const { summary, corporateEvents, dataQualityIssues, loans } = intelligence
  const warningIssues = dataQualityIssues.filter(
    (i) => i.severity === 'warning' || i.severity === 'error' || i.severity === 'fatal',
  )
  const infoIssues = dataQualityIssues.filter((i) => i.severity === 'info')

  return (
    <div className="space-y-6">
      {/* Executive Header */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold tracking-wide text-teal-700 uppercase">
              Executive Overview
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy-900">
              {intelligence.company}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {story.executiveSummary}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {corporateEvents.incorporationDate ? (
              <StatusBadge
                label={`Inc. ${formatDisplayDate(corporateEvents.incorporationDate)}`}
                tone="info"
                icon="info"
              />
            ) : null}
            {summary.latestFinancialYear ? (
              <StatusBadge
                label={`Latest: ${summary.latestFinancialYear}`}
                tone="accent"
                icon="check"
              />
            ) : null}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            Initial capital: <strong className="text-slate-800">{formatExactInr(corporateEvents.initialCapitalInr)}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            Latest observed shareholders:{' '}
            <strong className="text-slate-800">
              {corporateEvents.latestObservedShareholders
                ? `${corporateEvents.latestObservedShareholders.count} (${corporateEvents.latestObservedShareholders.financialYear}, unverified current)`
                : 'Unavailable'}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            Loan status:{' '}
            <strong className="text-slate-800">
              {loans.overallStatus === 'unresolved'
                ? 'Unresolved (chronology conflict)'
                : loans.overallStatus}
            </strong>
          </span>
        </div>
      </section>

      {/* Primary KPI Grid */}
      <section aria-label="Latest financial metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label={`Latest Revenue (${summary.latestFinancialYear ?? 'N/A'})`}
          value={formatCompactInr(summary.latestRevenueInr)}
          subtext={`Exact: ${formatExactInr(summary.latestRevenueInr)}`}
          icon={<TrendingUp className="h-4 w-4" />}
          badge={
            summary.latestFilingId ? (
              <button
                type="button"
                onClick={() => onInspectFiling(summary.latestFilingId!)}
                className="font-mono text-[11px] font-medium text-teal-800 underline decoration-teal-300 underline-offset-2 hover:text-teal-900"
              >
                {summary.latestFilingId}
              </button>
            ) : undefined
          }
        />

        <MetricCard
          label={`Latest Profit (${summary.latestFinancialYear ?? 'N/A'})`}
          value={formatCompactInr(summary.latestProfitInr)}
          valueTone={
            summary.latestProfitInr === null
              ? 'muted'
              : summary.latestProfitInr < 0
                ? 'negative'
                : 'positive'
          }
          subtext={`Exact: ${formatExactInr(summary.latestProfitInr)}`}
          badge={
            summary.latestGrowthDistortedBySuspiciousBase ? (
              <StatusBadge label="Prior YoY distorted" tone="warning" icon="warning" />
            ) : undefined
          }
        />

        <MetricCard
          label="Latest Profit Margin"
          value={formatPct(summary.latestProfitMarginPct)}
          valueTone={
            summary.latestProfitMarginPct === null
              ? 'muted'
              : summary.latestProfitMarginPct < 0
                ? 'negative'
                : 'default'
          }
          subtext={`${summary.profitableYears.length} profitable / ${summary.lossMakingYears.length} loss years`}
          icon={<Percent className="h-4 w-4" />}
        />

        <MetricCard
          label="Financial Coverage"
          value={`${summary.availableYearsCount} / ${summary.totalYearsInSeries} yrs`}
          subtext={
            summary.coveragePct !== null
              ? `${formatPct(summary.coveragePct)}${summary.missingYears.length > 0 ? ` · Missing ${summary.missingYears.join(', ')}` : ''}`
              : 'Unavailable'
          }
          icon={<Calendar className="h-4 w-4" />}
          badge={
            summary.missingYearsCount > 0 ? (
              <StatusBadge label={`${summary.missingYearsCount} missing`} tone="warning" icon="missing" />
            ) : (
              <StatusBadge label="Complete" tone="positive" icon="check" />
            )
          }
        />
      </section>

      {/* Revenue & Profit Visualizations */}
      <CompactRevenueProfitCharts series={intelligence.financialSeries} />

      {/* Company Story + Side Summary */}
      <div className="grid gap-6 xl:grid-cols-3">
        <section className="space-y-4 xl:col-span-2" aria-labelledby="company-story-heading">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="company-story-heading" className="text-lg font-semibold text-slate-900">
                Evidence-Backed Company Story
              </h2>
              <p className="text-xs text-slate-500">
                Generated deterministically from verified filings — zero external AI or fabricated explanations
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('sources')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-800 hover:text-teal-900"
            >
              Browse all source filings
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <StoryInsightsList
            insights={story.insights}
            onInspectFiling={onInspectFiling}
            compact
          />
        </section>

        <aside className="space-y-4">
          {/* Data-Quality Snapshot */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900">Data-Quality Summary</h3>
              <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded border border-amber-200 bg-amber-50 p-3">
                <dt className="text-xs text-amber-800">Warnings</dt>
                <dd className="mt-1 text-xl font-semibold text-amber-900 tabular-nums">
                  {warningIssues.length}
                </dd>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 p-3">
                <dt className="text-xs text-slate-600">Info notes</dt>
                <dd className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                  {infoIssues.length}
                </dd>
              </div>
            </dl>
            <ul className="mt-4 space-y-2 text-xs text-slate-700">
              {warningIssues.slice(0, 4).map((issue) => (
                <li key={issue.id} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600" aria-hidden="true" />
                  <span>{issue.title}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => onNavigate('data-quality')}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              View all {dataQualityIssues.length} checks
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </section>

          {/* Governance Snapshot */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <h3 className="text-base font-semibold text-slate-900">Key Milestones</h3>
            <ul className="mt-3 space-y-2.5 text-xs">
              {corporateEvents.events
                .filter((e) => e.type !== 'accounts_filed')
                .slice(0, 6)
                .map((evt) => (
                  <li key={evt.id} className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2 last:border-0 last:pb-0">
                    <div>
                      <p className="font-medium text-slate-800">{evt.title}</p>
                      <p className="text-slate-500">{formatDisplayDate(evt.date)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onInspectFiling(evt.sourceFilingId)}
                      className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-medium text-teal-800 hover:underline"
                    >
                      <FileText className="h-3 w-3" aria-hidden="true" />
                      {evt.sourceFilingId}
                    </button>
                  </li>
                ))}
            </ul>
            <button
              type="button"
              onClick={() => onNavigate('timeline')}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Open timeline & governance
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </section>

          {/* Key Limitations */}
          <section className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
              Key Interpretation Limits
            </h3>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-600">
              {story.keyLimitations.map((limit, i) => (
                <li key={i}>• {limit}</li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}
