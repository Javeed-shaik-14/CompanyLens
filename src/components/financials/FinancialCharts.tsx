import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useMemo, useState } from 'react'
import type { FinancialYearPoint } from '../../domain/index.ts'
import {
  formatAxisInr,
  formatCompactInr,
  formatExactInr,
  formatPct,
} from '../../utils/formatters.ts'
import { ChartCard } from '../common/ChartCard.tsx'

interface ChartDatum {
  readonly label: string
  readonly fy: string
  readonly revenueInr: number | null
  readonly profitInr: number | null
  readonly marginPct: number | null
  readonly yoyRevPct: number | null
  readonly filingId: string | null
  readonly status: FinancialYearPoint['reconciliationStatus']
  readonly isSuspicious: boolean
  readonly isRevised: boolean
  readonly distortedBase: boolean
}

function shortFyLabel(fy: string): string {
  return fy.replace(/^FY\s+/, '')
}

function toChartData(series: readonly FinancialYearPoint[]): ChartDatum[] {
  return series.map((p) => ({
    label: shortFyLabel(p.financialYear),
    fy: p.financialYear,
    revenueInr: p.revenueInr,
    profitInr: p.profitInr,
    marginPct: p.profitMarginPct,
    yoyRevPct: p.yoyRevenueGrowthPct,
    filingId: p.selectedFilingId,
    status: p.reconciliationStatus,
    isSuspicious: p.isSuspicious,
    isRevised: p.states.includes('revised'),
    distortedBase: p.growthDistortedBySuspiciousBase,
  }))
}

interface CustomTooltipProps {
  readonly active?: boolean
  readonly payload?: ReadonlyArray<{ readonly payload?: ChartDatum }>
  readonly mode: 'revenue' | 'profit' | 'margin' | 'yoy'
}

function FinancialTooltip({ active, payload, mode }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const datum = payload[0]?.payload
  if (!datum) return null

  return (
    <div className="max-w-xs rounded-md border border-slate-200 bg-white p-3 text-xs shadow-lg">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-1.5">
        <span className="font-semibold text-slate-900">{datum.fy}</span>
        {datum.filingId ? (
          <span className="font-mono text-[11px] text-slate-500">{datum.filingId}</span>
        ) : (
          <span className="text-[11px] text-slate-500">Missing</span>
        )}
      </div>

      {datum.status === 'missing' ? (
        <p className="mt-2 text-slate-600">
          Annual accounts missing — value unavailable (not zero).
        </p>
      ) : (
        <div className="mt-2 space-y-1 tabular-nums">
          {mode === 'revenue' ? (
            <>
              <p className="text-slate-700">
                Revenue:{' '}
                <span className="font-semibold text-slate-900">
                  {formatCompactInr(datum.revenueInr)}
                </span>
              </p>
              <p className="text-[11px] text-slate-500">
                Exact: {formatExactInr(datum.revenueInr)}
              </p>
            </>
          ) : null}

          {mode === 'profit' ? (
            <>
              <p className="text-slate-700">
                Profit / Loss:{' '}
                <span
                  className={`font-semibold ${
                    (datum.profitInr ?? 0) < 0 ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {formatCompactInr(datum.profitInr)}
                </span>
              </p>
              <p className="text-[11px] text-slate-500">
                Exact: {formatExactInr(datum.profitInr)}
              </p>
            </>
          ) : null}

          {mode === 'margin' ? (
            <p className="text-slate-700">
              Profit margin:{' '}
              <span className="font-semibold text-slate-900">
                {formatPct(datum.marginPct)}
              </span>
            </p>
          ) : null}

          {mode === 'yoy' ? (
            <p className="text-slate-700">
              YoY revenue growth:{' '}
              <span className="font-semibold text-slate-900">
                {formatPct(datum.yoyRevPct, { signed: true })}
              </span>
            </p>
          ) : null}

          {datum.isRevised ? (
            <p className="pt-1 text-[11px] font-medium text-blue-700">
              Revised accounts selected
            </p>
          ) : null}
          {datum.isSuspicious ? (
            <p className="pt-1 text-[11px] font-medium text-amber-800">
              Possible unit/scale inconsistency — reported value retained unchanged
            </p>
          ) : null}
          {mode === 'yoy' && datum.distortedBase ? (
            <p className="pt-1 text-[11px] font-medium text-amber-800">
              Distorted by suspicious prior-year comparison baseline
            </p>
          ) : null}
        </div>
      )}
    </div>
  )
}

function LegendDot({ color, label }: { readonly color: string; readonly label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color }} aria-hidden="true" />
      <span>{label}</span>
    </span>
  )
}

interface ChartsProps {
  readonly series: readonly FinancialYearPoint[]
}

export function CompactRevenueProfitCharts({ series }: ChartsProps) {
  const data = useMemo(() => toChartData(series), [series])

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <ChartCard
        title="Annual Revenue Trend"
        subtitle="INR (crores / lakhs), reconciled across all years"
        summary="Bar chart showing annual reported revenue in INR with missing periods left blank and suspicious reported scale highlighted in amber."
        legend={
          <>
            <LegendDot color="#0f766e" label="Reported" />
            <LegendDot color="#1d4ed8" label="Revised" />
            <LegendDot color="#d97706" label="Suspicious scale" />
          </>
        }
        footer="Missing financial years remain blank (never zero). Hover or tap any bar for exact INR."
      >
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#475569' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={formatAxisInr}
                tick={{ fontSize: 11, fill: '#475569' }}
                axisLine={false}
                tickLine={false}
                width={64}
              />
              <Tooltip content={<FinancialTooltip mode="revenue" />} />
              <Bar dataKey="revenueInr" radius={[3, 3, 0, 0]} maxBarSize={38}>
                {data.map((entry) => (
                  <Cell
                    key={entry.fy}
                    fill={
                      entry.isSuspicious
                        ? '#d97706'
                        : entry.isRevised
                          ? '#1d4ed8'
                          : '#0f766e'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      <ChartCard
        title="Profit and Loss Trend"
        subtitle="Net profit or loss in INR with zero baseline"
        summary="Bar chart showing annual profit in emerald and loss in rose across the reporting range, with missing periods omitted."
        legend={
          <>
            <LegendDot color="#059669" label="Profit" />
            <LegendDot color="#be123c" label="Loss" />
            <LegendDot color="#d97706" label="Suspicious scale" />
          </>
        }
        footer="Zero baseline shown explicitly. Missing periods remain blank."
      >
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#475569' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={formatAxisInr}
                tick={{ fontSize: 11, fill: '#475569' }}
                axisLine={false}
                tickLine={false}
                width={64}
              />
              <ReferenceLine y={0} stroke="#475569" strokeWidth={1.2} />
              <Tooltip content={<FinancialTooltip mode="profit" />} />
              <Bar dataKey="profitInr" radius={[3, 3, 0, 0]} maxBarSize={38}>
                {data.map((entry) => (
                  <Cell
                    key={entry.fy}
                    fill={
                      entry.isSuspicious
                        ? '#d97706'
                        : (entry.profitInr ?? 0) < 0
                          ? '#be123c'
                          : '#059669'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>
    </div>
  )
}

export function DetailedFinancialCharts({ series }: ChartsProps) {
  const [excludeDistortedYoy, setExcludeDistortedYoy] = useState(false)
  const data = useMemo(() => toChartData(series), [series])
  const yoyData = useMemo(
    () =>
      excludeDistortedYoy
        ? data.map((d) => (d.distortedBase ? { ...d, yoyRevPct: null } : d))
        : data,
    [data, excludeDistortedYoy],
  )
  const distortedPoints = useMemo(
    () => data.filter((d) => d.distortedBase && d.yoyRevPct !== null),
    [data],
  )

  return (
    <div className="space-y-6">
      <CompactRevenueProfitCharts series={series} />

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard
          title="Profit Margin Trend"
          subtitle="Profit ÷ Revenue × 100 (line breaks across missing years)"
          summary="Line chart showing annual profit margin percentage with connectNulls disabled so missing periods break the line."
          legend={
            <>
              <LegendDot color="#0f1f3d" label="Reported / revised" />
              <LegendDot color="#d97706" label="Suspicious scale period" />
            </>
          }
          footer="Line is intentionally broken at missing periods rather than interpolated."
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v: number) => `${v.toFixed(0)}%`}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <ReferenceLine y={0} stroke="#64748b" strokeDasharray="4 4" />
                <Tooltip content={<FinancialTooltip mode="margin" />} />
                <Line
                  type="monotone"
                  dataKey="marginPct"
                  stroke="#0f1f3d"
                  strokeWidth={2}
                  connectNulls={false}
                  dot={(dotProps) => {
                    const { cx, cy, payload } = dotProps as {
                      cx?: number
                      cy?: number
                      payload?: ChartDatum
                    }
                    if (cx === undefined || cy === undefined || !payload || payload.marginPct === null) {
                      return <g key={`empty-${payload?.fy ?? ''}`} />
                    }
                    const fill = payload.isSuspicious
                      ? '#d97706'
                      : payload.marginPct < 0
                        ? '#be123c'
                        : '#0f1f3d'
                    return (
                      <circle
                        key={`dot-${payload.fy}`}
                        cx={cx}
                        cy={cy}
                        r={payload.isSuspicious ? 5.5 : 4}
                        fill={fill}
                        stroke="#ffffff"
                        strokeWidth={1.5}
                      />
                    )
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Year-over-Year Revenue Growth"
          subtitle="Consecutive financial years only"
          summary="Bar chart showing year-over-year revenue growth percentage with optional toggle to exclude suspicious-base distorted bars for scale readability."
          headerAction={
            distortedPoints.length > 0 ? (
              <button
                type="button"
                aria-pressed={excludeDistortedYoy}
                onClick={() => setExcludeDistortedYoy((prev) => !prev)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  excludeDistortedYoy
                    ? 'border-teal-700 bg-teal-50 text-teal-900'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {excludeDistortedYoy
                  ? 'Show all (exact linear)'
                  : 'Readable scale (hide distorted)'}
              </button>
            ) : null
          }
          legend={
            <>
              <LegendDot color="#059669" label="Positive YoY" />
              <LegendDot color="#be123c" label="Negative YoY" />
              <LegendDot color="#d97706" label="Distorted / suspicious" />
            </>
          }
          footer={
            distortedPoints.length > 0
              ? `Exact distorted YoY retained: ${distortedPoints
                  .map((p) => `${p.fy} (${formatPct(p.yoyRevPct, { signed: true })})`)
                  .join(', ')}. Toggle above adjusts chart scale only without changing underlying values.`
              : 'YoY growth is null for the first year and immediately after any missing year.'
          }
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={yoyData} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v: number) => `${v.toLocaleString('en-IN')}%`}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                />
                <ReferenceLine y={0} stroke="#475569" strokeWidth={1.2} />
                <Tooltip content={<FinancialTooltip mode="yoy" />} />
                <Bar dataKey="yoyRevPct" radius={[3, 3, 0, 0]} maxBarSize={38}>
                  {yoyData.map((entry) => (
                    <Cell
                      key={entry.fy}
                      fill={
                        entry.isSuspicious || entry.distortedBase
                          ? '#d97706'
                          : (entry.yoyRevPct ?? 0) < 0
                            ? '#be123c'
                            : '#059669'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>
    </div>
  )
}
