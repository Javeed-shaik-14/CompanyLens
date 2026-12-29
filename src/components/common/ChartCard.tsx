import type { ReactNode } from 'react'

interface ChartCardProps {
  readonly title: string
  readonly subtitle?: string
  readonly summary: string
  readonly headerAction?: ReactNode
  readonly legend?: ReactNode
  readonly footer?: ReactNode
  readonly children: ReactNode
}

export function ChartCard({
  title,
  subtitle,
  summary,
  headerAction,
  legend,
  footer,
  children,
}: ChartCardProps) {
  return (
    <figure className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          {subtitle ? (
            <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
          ) : null}
        </div>
        {headerAction}
      </div>

      {legend ? (
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
          {legend}
        </div>
      ) : null}

      <div className="w-full min-w-0">{children}</div>

      <figcaption className="sr-only">{summary}</figcaption>

      {footer ? (
        <div className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-500">
          {footer}
        </div>
      ) : null}
    </figure>
  )
}
