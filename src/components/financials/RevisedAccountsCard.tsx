import { FileDiff, FileText } from 'lucide-react'
import type { ReconciledAccount } from '../../domain/index.ts'
import { formatDisplayDate, formatExactInr, formatPct } from '../../utils/formatters.ts'
import { StatusBadge } from '../common/StatusBadge.tsx'

interface RevisedAccountsCardProps {
  readonly revisedAccounts: readonly ReconciledAccount[]
  readonly onInspectFiling: (filingId: string) => void
}

export function RevisedAccountsCard({
  revisedAccounts,
  onInspectFiling,
}: RevisedAccountsCardProps) {
  if (revisedAccounts.length === 0) return null

  return (
    <section className="space-y-4" aria-labelledby="revised-accounts-heading">
      <div className="flex items-center gap-2">
        <FileDiff className="h-5 w-5 text-blue-700" aria-hidden="true" />
        <h2 id="revised-accounts-heading" className="text-lg font-semibold text-slate-900">
          Original vs. Revised Accounts Comparison
        </h2>
      </div>

      <div className="grid gap-4">
        {revisedAccounts.map((item) => {
          const selected = item.selected
          const baseline = item.superseded[0]
          const diff = item.revisionDiff
          if (!selected || !baseline || !diff) return null

          return (
            <article
              key={item.financialYear.canonical}
              className="rounded-lg border border-blue-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {item.financialYear.canonical}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600">{item.reason}</p>
                </div>
                <StatusBadge label="Revised selected" tone="accent" icon="revised" />
              </div>

              <p className="mt-3 text-[11px] text-slate-500 sm:hidden">
                Swipe horizontally to view full comparison →
              </p>
              <div className="mt-1 overflow-x-auto sm:mt-4">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-left text-xs font-semibold tracking-wide text-slate-600 uppercase">
                      <th className="px-3 py-2.5">Filing</th>
                      <th className="px-3 py-2.5">Role</th>
                      <th className="px-3 py-2.5">Filed Date</th>
                      <th className="px-3 py-2.5 text-right">Revenue (INR)</th>
                      <th className="px-3 py-2.5 text-right">Profit (INR)</th>
                      <th className="px-3 py-2.5 text-right">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    <tr>
                      <td className="px-3 py-2.5 font-mono font-medium text-slate-900">
                        {baseline.id}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge label="Superseded original" tone="neutral" icon="missing" />
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {formatDisplayDate(baseline.filed.iso)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-700">
                        {formatExactInr(baseline.revenue.inrValue)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-700">
                        {formatExactInr(baseline.profit.inrValue)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectFiling(baseline.id)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-teal-800 hover:bg-teal-50"
                        >
                          <FileText className="h-3 w-3" aria-hidden="true" />
                          Inspect
                        </button>
                      </td>
                    </tr>
                    <tr className="bg-blue-50/40">
                      <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                        {selected.id}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge label="Selected (Revised)" tone="positive" icon="check" />
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {formatDisplayDate(selected.filed.iso)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-slate-900">
                        {formatExactInr(selected.revenue.inrValue)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-slate-900">
                        {formatExactInr(selected.profit.inrValue)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectFiling(selected.id)}
                          className="inline-flex items-center gap-1 rounded border border-teal-200 bg-teal-50 px-2 py-1 text-xs font-medium text-teal-800 hover:bg-teal-100"
                        >
                          <FileText className="h-3 w-3" aria-hidden="true" />
                          Inspect
                        </button>
                      </td>
                    </tr>
                    <tr className="bg-slate-50 font-medium">
                      <td className="px-3 py-2.5 text-slate-700" colSpan={3}>
                        Revision Delta ({selected.id} − {baseline.id})
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right ${
                          diff.revenueDeltaInr >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {diff.revenueDeltaInr >= 0 ? '+' : ''}
                        {formatExactInr(diff.revenueDeltaInr)} ({formatPct(diff.revenueDeltaPct, { signed: true })})
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right ${
                          diff.profitDeltaInr >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {diff.profitDeltaInr >= 0 ? '+' : ''}
                        {formatExactInr(diff.profitDeltaInr)} ({formatPct(diff.profitDeltaPct, { signed: true })})
                      </td>
                      <td className="px-3 py-2.5" />
                    </tr>
                  </tbody>
                </table>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
