import { FileText } from 'lucide-react'
import type { EvidenceKind, StoryInsight } from '../../domain/index.ts'
import { StatusBadge, type BadgeTone } from '../common/StatusBadge.tsx'

interface StoryInsightsListProps {
  readonly insights: readonly StoryInsight[]
  readonly onInspectFiling: (filingId: string) => void
  readonly compact?: boolean
}

const EVIDENCE_BADGE: Record<EvidenceKind, { label: string; tone: BadgeTone }> = {
  reported_fact: { label: 'Reported fact', tone: 'neutral' },
  calculated_metric: { label: 'Calculated metric', tone: 'accent' },
  rule_based_observation: { label: 'Rule observation', tone: 'info' },
  unresolved_uncertainty: { label: 'Unresolved uncertainty', tone: 'warning' },
}

export function StoryInsightsList({
  insights,
  onInspectFiling,
  compact = false,
}: StoryInsightsListProps) {
  return (
    <ol className={compact ? 'space-y-3' : 'space-y-4'}>
      {insights.map((insight) => {
        const evidence = EVIDENCE_BADGE[insight.evidenceKind]
        const isWarning = insight.severity === 'warning' || insight.severity === 'error'
        return (
          <li
            key={insight.id}
            className={`rounded-lg border p-4 ${
              isWarning
                ? 'border-amber-200 bg-amber-50/40'
                : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600 tabular-nums">
                  {insight.order}
                </span>
                <h4 className="text-sm font-semibold text-slate-900">
                  {insight.title}
                </h4>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusBadge
                  label={evidence.label}
                  tone={evidence.tone}
                  icon={insight.evidenceKind === 'unresolved_uncertainty' ? 'warning' : 'none'}
                />
              </div>
            </div>

            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {insight.summary}
            </p>

            {insight.metrics.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {insight.metrics.map((m) => (
                  <span
                    key={`${insight.id}-${m.label}`}
                    className="rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 tabular-nums"
                  >
                    <span className="text-slate-500">{m.label}: </span>
                    <span className="font-semibold text-slate-900">{m.value}</span>
                  </span>
                ))}
              </div>
            ) : null}

            {insight.limitation ? (
              <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
                <span className="font-medium text-slate-600">Limitation: </span>
                {insight.limitation}
              </p>
            ) : null}

            {insight.filingIds.length > 0 ? (
              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
                <span className="text-[11px] font-medium text-slate-500 uppercase">
                  Evidence:
                </span>
                {insight.filingIds.map((fid) => (
                  <button
                    key={`${insight.id}-${fid}`}
                    type="button"
                    onClick={() => onInspectFiling(fid)}
                    className="inline-flex items-center gap-1 rounded border border-teal-200 bg-teal-50 px-2 py-0.5 font-mono text-xs font-medium text-teal-800 hover:bg-teal-100"
                  >
                    <FileText className="h-3 w-3" aria-hidden="true" />
                    {fid}
                  </button>
                ))}
              </div>
            ) : null}
          </li>
        )
      })}
    </ol>
  )
}
