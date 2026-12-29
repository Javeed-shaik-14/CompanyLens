import type { ReactNode } from 'react'

interface MetricCardProps {
  readonly label: string
  readonly value: string
  readonly subtext?: string
  readonly badge?: ReactNode
  readonly valueTone?: 'default' | 'positive' | 'negative' | 'muted'
  readonly icon?: ReactNode
}

const VALUE_TONE_CLASS = {
  default: 'text-slate-900',
  positive: 'text-emerald-700',
  negative: 'text-rose-700',
  muted: 'text-slate-500',
} as const

export function MetricCard({
  label,
  value,
  subtext,
  badge,
  valueTone = 'default',
  icon,
}: MetricCardProps) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
          {label}
        </p>
        {icon ? (
          <span className="text-slate-400" aria-hidden="true">
            {icon}
          </span>
        ) : null}
      </div>
      <p
        className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${VALUE_TONE_CLASS[valueTone]}`}
      >
        {value}
      </p>
      {(subtext || badge) ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {badge}
          {subtext ? (
            <p className="text-xs text-slate-600 tabular-nums">{subtext}</p>
          ) : null}
        </div>
      ) : null}
    </article>
  )
}
