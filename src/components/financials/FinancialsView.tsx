import { useMemo } from 'react'
import { AlertTriangle, FileText } from 'lucide-react'
import type { CompanyIntelligence } from '../../domain/index.ts'
import {
  formatCompactInr,
  formatExactInr,
  formatPct,
  UNAVAILABLE_LABEL,
} from '../../utils/formatters.ts'
import { StatusBadge } from '../common/StatusBadge.tsx'
import { DetailedFinancialCharts } from './FinancialCharts.tsx'
import { RevisedAccountsCard } from './RevisedAccountsCard.tsx'

interface FinancialsViewProps {
  readonly intelligence: CompanyIntelligence
  readonly onInspectFiling: (filingId: string) => void
}

export function FinancialsView({
  intelligence,
  onInspectFiling,
}: FinancialsViewProps) {
  const { financialSeries, reconciliation, summary, duplicates } = intelligence
  const duplicateIds = useMemo(
    () => new Set(duplicates.filter((d) => d.status === 'equivalent').map((d) => d.id)),
    [duplicates],
  )
  const revisedAccounts = useMemo(
    () => reconciliation.reconciled.filter((r) => r.status === 'revised' && r.revisionDiff !== null),
    [reconciliation.reconciled],
  )

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold tracking-wide text-teal-700 uppercase">
          Financial Performance
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy-900">
          Reconciled Annual Accounts & Trends
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Showing {reconciliation.selectedAccountsCount} reconciled accounts across {summary.totalYearsInSeries} financial years ({formatPct(summary.coveragePct)} coverage). Raw Accounts occurrences: {reconciliation.rawAccountsCount}.
        </p>
      </header>

      {summary.affectedBySuspiciousValues ? (
        <div
          className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          role="note"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
          <p>
            <strong>Suspicious reported scale retained:</strong> Reported figures for flagged periods remain unchanged and included in official totals. Growth metrics using a suspicious prior-year baseline are labeled explicitly.
          </p>
        </div>
      ) : null}

      <DetailedFinancialCharts series={financialSeries} />

      {/* Reconciled Financial Accounts Table */}
      <section className="rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Reconciled Financial Accounts Table
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Exact INR values with reporting status, margins, and consecutive YoY revenue growth. Missing values display as Unavailable, never zero.
          </p>
        </div>
        <p className="border-b border-slate-100 px-4 py-1.5 text-[11px] text-slate-500 sm:hidden">
          Swipe horizontally to view all columns →
        </p>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-xs font-semibold tracking-wide text-slate-600 uppercase">
                <th className="px-4 py-3 whitespace-nowrap">Financial Year</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Revenue</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Profit / Loss</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Margin</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">YoY Rev Growth</th>
                <th className="px-4 py-3 whitespace-nowrap">Status</th>
                <th className="px-4 py-3 whitespace-nowrap">Filing ID</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {financialSeries.map((row) => {
                const isDupConsolidated =
                  row.selectedFilingId !== null && duplicateIds.has(row.selectedFilingId)
                return (
                  <tr
                    key={row.financialYear}
                    className={
                      row.reconciliationStatus === 'missing'
                        ? 'bg-slate-50/80 text-slate-500'
                        : row.isSuspicious
                          ? 'bg-amber-50/40'
                          : ''
                    }
                  >
                    <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {row.financialYear}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {row.revenueInr !== null ? (
                        <div>
                          <div className="font-medium text-slate-900">{formatCompactInr(row.revenueInr)}</div>
                          <div className="text-[11px] text-slate-500">{formatExactInr(row.revenueInr)}</div>
                        </div>
                      ) : (
                        <span className="text-slate-400">{UNAVAILABLE_LABEL}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {row.profitInr !== null ? (
                        <div>
                          <div className={`font-medium ${row.profitInr < 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                            {formatCompactInr(row.profitInr)}
                          </div>
                          <div className="text-[11px] text-slate-500">{formatExactInr(row.profitInr)}</div>
                        </div>
                      ) : (
                        <span className="text-slate-400">{UNAVAILABLE_LABEL}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap text-slate-700">
                      {formatPct(row.profitMarginPct)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {row.yoyRevenueGrowthPct !== null ? (
                        <div className="inline-flex flex-col items-end gap-0.5">
                          <span
                            className={`font-medium ${
                              row.growthDistortedBySuspiciousBase || row.isSuspicious
                                ? 'text-amber-800'
                                : row.yoyRevenueGrowthPct < 0
                                  ? 'text-rose-700'
                                  : 'text-emerald-700'
                            }`}
                          >
                            {formatPct(row.yoyRevenueGrowthPct, { signed: true })}
                          </span>
                          {row.growthDistortedBySuspiciousBase ? (
                            <span className="text-[10px] font-medium text-amber-800">
                              Distorted base
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-slate-400">{UNAVAILABLE_LABEL}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {row.reconciliationStatus === 'missing' ? (
                          <StatusBadge label="Missing" tone="neutral" icon="missing" />
                        ) : null}
                        {row.reconciliationStatus === 'reported' && !row.isSuspicious ? (
                          <StatusBadge label="Reported" tone="positive" icon="check" />
                        ) : null}
                        {row.reconciliationStatus === 'revised' ? (
                          <StatusBadge label="Revised" tone="accent" icon="revised" />
                        ) : null}
                        {row.reconciliationStatus === 'unresolved' ? (
                          <StatusBadge label="Unresolved" tone="negative" icon="error" />
                        ) : null}
                        {row.isSuspicious ? (
                          <StatusBadge label="Suspicious scale" tone="warning" icon="warning" />
                        ) : null}
                        {isDupConsolidated ? (
                          <StatusBadge label="Dup consolidated" tone="info" icon="info" />
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {row.selectedFilingId ?? UNAVAILABLE_LABEL}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {row.selectedFilingId ? (
                        <button
                          type="button"
                          onClick={() => onInspectFiling(row.selectedFilingId!)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-teal-800 hover:bg-teal-50"
                        >
                          <FileText className="h-3 w-3" aria-hidden="true" />
                          Inspect
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <RevisedAccountsCard
        revisedAccounts={revisedAccounts}
        onInspectFiling={onInspectFiling}
      />
    </div>
  )
}
