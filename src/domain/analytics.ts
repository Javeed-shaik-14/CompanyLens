import type {
  AccountsReconciliationResult,
  DataStateFlag,
  FinancialSummaryMetrics,
  FinancialYearPoint,
  ProfitLossTransition,
  ReconciledAccount,
  RevenueCagrMetric,
  RevenueExtreme,
} from './intelligenceTypes.ts'

export function formatCanonicalFinancialYear(startYear: number): string {
  const endYear = startYear + 1
  return `FY ${startYear}–${String(endYear % 100).padStart(2, '0')}`
}

export function calculateProfitMarginPct(
  profitInr: number | null,
  revenueInr: number | null,
): number | null {
  if (profitInr === null || revenueInr === null) {
    return null
  }
  if (!Number.isFinite(profitInr) || !Number.isFinite(revenueInr) || revenueInr === 0) {
    return null
  }
  const margin = (profitInr / revenueInr) * 100
  return Number.isFinite(margin) ? margin : null
}

/**
 * Percentage growth = (current - previous) / previous * 100.
 * Returns null if either input is unavailable or if previous <= 0 (zero denominator or
 * negative baseline where percentage growth is mathematically misleading).
 */
export function calculatePercentageGrowth(
  current: number | null,
  previous: number | null,
): number | null {
  if (current === null || previous === null) {
    return null
  }
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous <= 0) {
    return null
  }
  const growth = ((current - previous) / previous) * 100
  return Number.isFinite(growth) ? growth : null
}

export function classifyProfitLossTransition(
  currentProfit: number | null,
  previousProfit: number | null,
): ProfitLossTransition {
  if (currentProfit === null || previousProfit === null) {
    return 'not_applicable'
  }
  if (previousProfit > 0) {
    if (currentProfit > 0) return 'continued_profit'
    if (currentProfit < 0) return 'profit_to_loss'
    return 'profit_to_breakeven'
  }
  if (previousProfit < 0) {
    if (currentProfit > 0) return 'loss_to_profit'
    if (currentProfit < 0) return 'continued_loss'
    return 'loss_to_breakeven'
  }
  if (currentProfit > 0) return 'breakeven_to_profit'
  if (currentProfit < 0) return 'breakeven_to_loss'
  return 'continued_breakeven'
}

export interface BuildSeriesOptions {
  readonly suspiciousYears?: ReadonlySet<string>
  readonly issueIdsByYear?: ReadonlyMap<string, readonly string[]>
}

/**
 * Builds a continuous chronological financial-year series spanning the earliest to latest
 * reconciled Accounts period, explicitly inserting missing years with null figures.
 * YoY comparisons strictly require consecutive financial years.
 */
export function buildFinancialSeries(
  reconciliation: AccountsReconciliationResult,
  options: BuildSeriesOptions = {},
): FinancialYearPoint[] {
  if (reconciliation.reconciled.length === 0) {
    return []
  }

  const suspiciousYears = options.suspiciousYears ?? new Set<string>()
  const issueIdsByYear = options.issueIdsByYear ?? new Map<string, readonly string[]>()

  const byStartYear = new Map<number, ReconciledAccount>()
  let minStart = Number.POSITIVE_INFINITY
  let maxStart = Number.NEGATIVE_INFINITY

  for (const item of reconciliation.reconciled) {
    byStartYear.set(item.financialYear.startYear, item)
    if (item.financialYear.startYear < minStart) minStart = item.financialYear.startYear
    if (item.financialYear.startYear > maxStart) maxStart = item.financialYear.startYear
  }

  const points: FinancialYearPoint[] = []

  for (let startYear = minStart; startYear <= maxStart; startYear += 1) {
    const endYear = startYear + 1
    const entry = byStartYear.get(startYear)
    const fyLabel = entry?.financialYear.canonical ?? formatCanonicalFinancialYear(startYear)
    const isSuspicious = suspiciousYears.has(fyLabel)
    const issueIds = issueIdsByYear.get(fyLabel) ?? []

    if (entry === undefined) {
      points.push({
        financialYear: fyLabel,
        startYear,
        endYear,
        states: ['missing'],
        reconciliationStatus: 'missing',
        selectedFilingId: null,
        supersededFilingIds: [],
        revenueInr: null,
        profitInr: null,
        profitMarginPct: null,
        yoyRevenueGrowthPct: null,
        yoyProfitGrowthPct: null,
        marginChangePp: null,
        profitLossTransition: 'not_applicable',
        isSuspicious: false,
        growthDistortedBySuspiciousBase: false,
        issueIds,
        sourceRefs: [],
        reconciliationReason: `No Accounts filing available for ${fyLabel}. Values are null and never interpolated or zero-filled.`,
      })
      continue
    }

    const selected = entry.selected
    const revenueInr = selected !== null ? selected.revenue.inrValue : null
    const profitInr = selected !== null ? selected.profit.inrValue : null
    const profitMarginPct = calculateProfitMarginPct(profitInr, revenueInr)

    const prevPoint = points.length > 0 ? points[points.length - 1] : null
    const isConsecutivePrev =
      prevPoint !== null && prevPoint.endYear === startYear

    const yoyRevenueGrowthPct = isConsecutivePrev
      ? calculatePercentageGrowth(revenueInr, prevPoint.revenueInr)
      : null

    const yoyProfitGrowthPct = isConsecutivePrev
      ? calculatePercentageGrowth(profitInr, prevPoint.profitInr)
      : null

    const marginChangePp =
      isConsecutivePrev && profitMarginPct !== null && prevPoint.profitMarginPct !== null
        ? profitMarginPct - prevPoint.profitMarginPct
        : null

    const profitLossTransition = isConsecutivePrev
      ? classifyProfitLossTransition(profitInr, prevPoint.profitInr)
      : 'not_applicable'

    const growthDistortedBySuspiciousBase =
      isConsecutivePrev &&
      prevPoint.isSuspicious &&
      (yoyRevenueGrowthPct !== null || yoyProfitGrowthPct !== null || marginChangePp !== null)

    const states: DataStateFlag[] = []
    if (entry.status === 'unresolved') {
      states.push('unresolved')
    } else if (entry.status === 'revised') {
      states.push('reported', 'revised')
    } else {
      states.push('reported')
    }
    if (isSuspicious) {
      states.push('suspicious')
    }

    points.push({
      financialYear: fyLabel,
      startYear,
      endYear,
      states,
      reconciliationStatus: entry.status,
      selectedFilingId: selected?.id ?? null,
      supersededFilingIds: entry.superseded.map((s) => s.id),
      revenueInr,
      profitInr,
      profitMarginPct,
      yoyRevenueGrowthPct,
      yoyProfitGrowthPct,
      marginChangePp,
      profitLossTransition,
      isSuspicious,
      growthDistortedBySuspiciousBase,
      issueIds,
      sourceRefs: entry.candidates.flatMap((c) => c.sourceRefs),
      reconciliationReason: entry.reason,
    })
  }

  return points
}

export function calculateRevenueCagr(
  series: readonly FinancialYearPoint[],
): RevenueCagrMetric | null {
  const withRevenue = series.filter(
    (p): p is FinancialYearPoint & { revenueInr: number; selectedFilingId: string } =>
      p.revenueInr !== null && p.selectedFilingId !== null,
  )
  if (withRevenue.length < 2) {
    return null
  }

  const first = withRevenue[0]
  const last = withRevenue[withRevenue.length - 1]
  const periods = last.startYear - first.startYear

  if (periods < 1 || first.revenueInr <= 0 || last.revenueInr < 0) {
    return null
  }

  const cagrPct = (Math.pow(last.revenueInr / first.revenueInr, 1 / periods) - 1) * 100
  if (!Number.isFinite(cagrPct)) {
    return null
  }

  return {
    startYear: first.financialYear,
    endYear: last.financialYear,
    startFilingId: first.selectedFilingId,
    endFilingId: last.selectedFilingId,
    periods,
    cagrPct,
    includesSuspiciousEndpoints: first.isSuspicious || last.isSuspicious,
  }
}

export function calculateFinancialSummary(
  series: readonly FinancialYearPoint[],
): FinancialSummaryMetrics {
  const totalYearsInSeries = series.length
  const availablePoints = series.filter(
    (p): p is FinancialYearPoint & { revenueInr: number; profitInr: number; selectedFilingId: string } =>
      p.revenueInr !== null && p.profitInr !== null && p.selectedFilingId !== null,
  )
  const missingYears = series
    .filter((p) => p.reconciliationStatus === 'missing')
    .map((p) => p.financialYear)

  const latest =
    availablePoints.length > 0 ? availablePoints[availablePoints.length - 1] : null

  let highestRevenue: RevenueExtreme | null = null
  let lowestRevenue: RevenueExtreme | null = null
  const profitableYears: string[] = []
  const lossMakingYears: string[] = []
  const breakevenYears: string[] = []

  for (const point of availablePoints) {
    const extreme: RevenueExtreme = {
      financialYear: point.financialYear,
      filingId: point.selectedFilingId,
      amountInr: point.revenueInr,
      isSuspicious: point.isSuspicious,
    }
    if (highestRevenue === null || point.revenueInr > highestRevenue.amountInr) {
      highestRevenue = extreme
    }
    if (lowestRevenue === null || point.revenueInr < lowestRevenue.amountInr) {
      lowestRevenue = extreme
    }
    if (point.profitInr > 0) profitableYears.push(point.financialYear)
    else if (point.profitInr < 0) lossMakingYears.push(point.financialYear)
    else breakevenYears.push(point.financialYear)
  }

  const availableYearsCount = availablePoints.length
  const missingYearsCount = missingYears.length
  const coverageRatio =
    totalYearsInSeries > 0 ? availableYearsCount / totalYearsInSeries : null
  const coveragePct = coverageRatio !== null ? coverageRatio * 100 : null
  const revenueCagr = calculateRevenueCagr(series)
  const affectedBySuspiciousValues = series.some((p) => p.isSuspicious)

  const calculationNotes: string[] = [
    'Profit margin = (profit / revenue) × 100; null when revenue is missing or zero.',
    'YoY growth compares strictly consecutive financial years only; null across missing years or zero/negative baselines.',
    'Full floating-point precision is retained internally; round only when displaying in UI.',
  ]
  if (affectedBySuspiciousValues) {
    const flagged = series.filter((p) => p.isSuspicious).map((p) => p.financialYear)
    calculationNotes.push(
      `Suspicious reported values remain included in official metrics (${flagged.join(', ')}) and may materially distort YoY comparisons and lowest-revenue extremes.`,
    )
  }

  return {
    latestFinancialYear: latest?.financialYear ?? null,
    latestFilingId: latest?.selectedFilingId ?? null,
    latestRevenueInr: latest?.revenueInr ?? null,
    latestProfitInr: latest?.profitInr ?? null,
    latestProfitMarginPct: latest?.profitMarginPct ?? null,
    latestIsSuspicious: latest?.isSuspicious ?? false,
    latestYoyRevenueGrowthPct: latest?.yoyRevenueGrowthPct ?? null,
    latestYoyProfitGrowthPct: latest?.yoyProfitGrowthPct ?? null,
    latestMarginChangePp: latest?.marginChangePp ?? null,
    latestGrowthDistortedBySuspiciousBase: latest?.growthDistortedBySuspiciousBase ?? false,
    latestProfitLossTransition: latest?.profitLossTransition ?? 'not_applicable',
    highestRevenue,
    lowestRevenue,
    profitableYears,
    lossMakingYears,
    breakevenYears,
    totalYearsInSeries,
    availableYearsCount,
    missingYearsCount,
    missingYears,
    coverageRatio,
    coveragePct,
    revenueCagr,
    affectedBySuspiciousValues,
    calculationNotes,
  }
}
