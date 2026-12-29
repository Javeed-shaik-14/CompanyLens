import type {
  AccountsReconciliationResult,
  AnomalyThresholds,
  DataQualityIssue,
  FinancialYearPoint,
  LoanReconciliationResult,
} from './intelligenceTypes.ts'
import type { DuplicateGroupInfo, ProcessingIssue } from './types.ts'

/**
 * Approved configurable default anomaly thresholds (Phase 4 finalization).
 * Heuristic indicators only — not proof of incorrect reporting, fraud, or financial distress.
 * Callers can override any threshold via DetectAnomaliesInput.thresholds.
 */
export const DEFAULT_ANOMALY_THRESHOLDS: AnomalyThresholds = {
  revenueDropWarningPct: -50,
  revenueJumpWarningPct: 200,
  scaleDiscrepancyRatio: 10,
  minScaleComparisonRevenueInr: 100_000,
  status: 'approved_default',
}

function sanitizeIdPart(value: string): string {
  return value.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function formatPct(value: number): string {
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`
}

export interface DetectAnomaliesInput {
  readonly series: readonly FinancialYearPoint[]
  readonly reconciliation: AccountsReconciliationResult
  readonly loans: LoanReconciliationResult
  readonly duplicates: readonly DuplicateGroupInfo[]
  readonly pipelineIssues: readonly ProcessingIssue[]
  readonly thresholds?: Partial<Omit<AnomalyThresholds, 'status'>>
}

export interface AnomalyDetectionResult {
  readonly issues: readonly DataQualityIssue[]
  readonly suspiciousYears: ReadonlySet<string>
  readonly issueIdsByYear: ReadonlyMap<string, readonly string[]>
  readonly thresholds: AnomalyThresholds
}

function resolveThresholds(
  overrides?: Partial<Omit<AnomalyThresholds, 'status'>>,
): AnomalyThresholds {
  if (overrides === undefined) {
    return DEFAULT_ANOMALY_THRESHOLDS
  }
  return {
    revenueDropWarningPct:
      overrides.revenueDropWarningPct ?? DEFAULT_ANOMALY_THRESHOLDS.revenueDropWarningPct,
    revenueJumpWarningPct:
      overrides.revenueJumpWarningPct ?? DEFAULT_ANOMALY_THRESHOLDS.revenueJumpWarningPct,
    scaleDiscrepancyRatio:
      overrides.scaleDiscrepancyRatio ?? DEFAULT_ANOMALY_THRESHOLDS.scaleDiscrepancyRatio,
    minScaleComparisonRevenueInr:
      overrides.minScaleComparisonRevenueInr ??
      DEFAULT_ANOMALY_THRESHOLDS.minScaleComparisonRevenueInr,
    status: 'custom_configured',
  }
}

function appendYearIssue(
  map: Map<string, string[]>,
  year: string | null,
  issueId: string,
): void {
  if (year === null) return
  const existing = map.get(year)
  if (existing !== undefined) {
    if (!existing.includes(issueId)) existing.push(issueId)
  } else {
    map.set(year, [issueId])
  }
}

/**
 * Transparent, rule-based data-quality and anomaly detector.
 * Distinguishes data-quality warnings from confirmed business risks and never modifies reported figures.
 */
export function detectDataQualityIssues(
  input: DetectAnomaliesInput,
): AnomalyDetectionResult {
  const thresholds = resolveThresholds(input.thresholds)
  const issues: DataQualityIssue[] = []
  const suspiciousYears = new Set<string>()
  const issueIdsByYear = new Map<string, string[]>()

  const pushIssue = (issue: DataQualityIssue, extraYears: readonly string[] = []): void => {
    issues.push(issue)
    appendYearIssue(issueIdsByYear, issue.affectedPeriod, issue.id)
    for (const year of extraYears) {
      appendYearIssue(issueIdsByYear, year, issue.id)
    }
  }

  // 1. Scale inconsistency detection (e.g., 10x–100x single-year trough/spike matching unit mismatch)
  const { series } = input
  const scaleFlaggedEdgeKeys = new Set<string>()

  for (let i = 1; i < series.length - 1; i += 1) {
    const prev = series[i - 1]
    const curr = series[i]
    const next = series[i + 1]

    if (
      prev.endYear !== curr.startYear ||
      curr.endYear !== next.startYear ||
      prev.revenueInr === null ||
      curr.revenueInr === null ||
      next.revenueInr === null ||
      prev.revenueInr <= 0 ||
      curr.revenueInr <= 0 ||
      next.revenueInr <= 0 ||
      curr.selectedFilingId === null
    ) {
      continue
    }

    const maxRevenue = Math.max(prev.revenueInr, curr.revenueInr, next.revenueInr)
    if (maxRevenue < thresholds.minScaleComparisonRevenueInr) {
      continue
    }

    const dropRatio = prev.revenueInr / curr.revenueInr
    const reboundRatio = next.revenueInr / curr.revenueInr
    const spikeFromPrev = curr.revenueInr / prev.revenueInr
    const dropToNext = curr.revenueInr / next.revenueInr

    const isTrough =
      dropRatio >= thresholds.scaleDiscrepancyRatio &&
      reboundRatio >= thresholds.scaleDiscrepancyRatio
    const isSpike =
      spikeFromPrev >= thresholds.scaleDiscrepancyRatio &&
      dropToNext >= thresholds.scaleDiscrepancyRatio

    if (isTrough || isSpike) {
      suspiciousYears.add(curr.financialYear)
      scaleFlaggedEdgeKeys.add(`${prev.financialYear}->${curr.financialYear}`)
      scaleFlaggedEdgeKeys.add(`${curr.financialYear}->${next.financialYear}`)

      const dropPct = ((curr.revenueInr - prev.revenueInr) / prev.revenueInr) * 100
      const nextPct = ((next.revenueInr - curr.revenueInr) / curr.revenueInr) * 100
      const directionLabel = isTrough ? 'drop and rebound' : 'spike and reversal'

      pushIssue(
        {
          id: `DQ-SCALE-${curr.selectedFilingId}`,
          category: 'scale_inconsistency',
          severity: 'warning',
          nature: 'data_quality_warning',
          title: `Possible unit/scale inconsistency in ${curr.financialYear} (${curr.selectedFilingId})`,
          explanation: `Filing ${curr.selectedFilingId} reports revenue of ₹${curr.revenueInr.toLocaleString('en-IN')} (${formatPct(dropPct)} vs ${prev.financialYear} ₹${prev.revenueInr.toLocaleString('en-IN')}, followed by ${formatPct(nextPct)} in ${next.financialYear} ₹${next.revenueInr.toLocaleString('en-IN')}). This sharp single-year ${directionLabel} exceeds the ${thresholds.scaleDiscrepancyRatio}× scale threshold. Reported values are retained unchanged and materially distort adjacent YoY growth calculations.`,
          affectedPeriod: curr.financialYear,
          sourceFilingIds: [
            prev.selectedFilingId ?? '',
            curr.selectedFilingId,
            next.selectedFilingId ?? '',
          ].filter((id) => id.length > 0),
          supportingValues: {
            previousYear: prev.financialYear,
            previousRevenueInr: prev.revenueInr,
            flaggedYear: curr.financialYear,
            flaggedFilingId: curr.selectedFilingId,
            flaggedRevenueInr: curr.revenueInr,
            flaggedProfitInr: curr.profitInr,
            nextYear: next.financialYear,
            nextRevenueInr: next.revenueInr,
            prevToCurrRatio: Number(dropRatio.toFixed(4)),
            nextToCurrRatio: Number(reboundRatio.toFixed(4)),
            prevToCurrChangePct: dropPct,
            currToNextChangePct: nextPct,
          },
          rule: `Consecutive revenue ratio >= ${thresholds.scaleDiscrepancyRatio}× on both sides of a period (max revenue >= ₹${thresholds.minScaleComparisonRevenueInr.toLocaleString('en-IN')}).`,
          recommendedInterpretation:
            'Possible reporting-unit or scale error (for example, crores filed as lakhs) requiring verification against audited statements — not proof of business collapse or recovery. Do not silently adjust reported values.',
        },
        [prev.financialYear, next.financialYear],
      )
    }
  }

  // 2. Large YoY revenue drops / jumps across consecutive periods
  for (let i = 1; i < series.length; i += 1) {
    const prev = series[i - 1]
    const curr = series[i]
    if (
      prev.endYear !== curr.startYear ||
      curr.yoyRevenueGrowthPct === null ||
      prev.revenueInr === null ||
      curr.revenueInr === null
    ) {
      continue
    }

    const edgeKey = `${prev.financialYear}->${curr.financialYear}`
    const crossesScaleAnomaly = scaleFlaggedEdgeKeys.has(edgeKey)
    const maxPairRevenue = Math.max(prev.revenueInr, curr.revenueInr)
    if (maxPairRevenue < thresholds.minScaleComparisonRevenueInr) {
      continue
    }

    const ratio = prev.revenueInr > 0 ? curr.revenueInr / prev.revenueInr : null
    const isEdgeScaleShift =
      !crossesScaleAnomaly &&
      ratio !== null &&
      (ratio >= thresholds.scaleDiscrepancyRatio ||
        ratio <= 1 / thresholds.scaleDiscrepancyRatio)

    if (curr.yoyRevenueGrowthPct <= thresholds.revenueDropWarningPct) {
      pushIssue({
        id: `DQ-REV-DROP-${sanitizeIdPart(curr.financialYear)}`,
        category: 'revenue_anomaly',
        severity: 'warning',
        nature: 'data_quality_warning',
        title: `Large reported revenue drop in ${curr.financialYear}`,
        explanation: `Reported revenue fell ${formatPct(curr.yoyRevenueGrowthPct)} YoY from ₹${prev.revenueInr.toLocaleString('en-IN')} (${prev.financialYear}) to ₹${curr.revenueInr.toLocaleString('en-IN')} (${curr.financialYear}).${crossesScaleAnomaly || isEdgeScaleShift ? ' This coincides with a possible scale/unit inconsistency and may not reflect an actual operating collapse.' : ' Verify against management commentary or audited statements.'}`,
        affectedPeriod: curr.financialYear,
        sourceFilingIds: [prev.selectedFilingId ?? '', curr.selectedFilingId ?? ''].filter(
          (id) => id.length > 0,
        ),
        supportingValues: {
          previousYear: prev.financialYear,
          previousRevenueInr: prev.revenueInr,
          currentYear: curr.financialYear,
          currentRevenueInr: curr.revenueInr,
          yoyRevenueGrowthPct: curr.yoyRevenueGrowthPct,
          crossesScaleAnomaly,
        },
        rule: `YoY revenue change <= ${thresholds.revenueDropWarningPct}%.`,
        recommendedInterpretation: crossesScaleAnomaly || isEdgeScaleShift
          ? 'Treat as a potential data-scale distortion until verified with source documents.'
          : 'Confirm whether the decline reflects a genuine business contraction, business interruption, or reporting difference.',
      })
    } else if (curr.yoyRevenueGrowthPct >= thresholds.revenueJumpWarningPct) {
      pushIssue({
        id: `DQ-REV-JUMP-${sanitizeIdPart(curr.financialYear)}`,
        category: 'revenue_anomaly',
        severity: 'warning',
        nature: 'data_quality_warning',
        title: `Large reported revenue jump in ${curr.financialYear}`,
        explanation: `Reported revenue rose ${formatPct(curr.yoyRevenueGrowthPct)} YoY from ₹${prev.revenueInr.toLocaleString('en-IN')} (${prev.financialYear}) to ₹${curr.revenueInr.toLocaleString('en-IN')} (${curr.financialYear}).${crossesScaleAnomaly ? ` Baseline period ${prev.financialYear} is flagged for a possible scale/unit inconsistency, so this percentage is likely distorted.` : ' Early-stage growth from a small prior-year base can naturally exceed this threshold.'}`,
        affectedPeriod: curr.financialYear,
        sourceFilingIds: [prev.selectedFilingId ?? '', curr.selectedFilingId ?? ''].filter(
          (id) => id.length > 0,
        ),
        supportingValues: {
          previousYear: prev.financialYear,
          previousRevenueInr: prev.revenueInr,
          currentYear: curr.financialYear,
          currentRevenueInr: curr.revenueInr,
          yoyRevenueGrowthPct: curr.yoyRevenueGrowthPct,
          crossesScaleAnomaly,
        },
        rule: `YoY revenue change >= +${thresholds.revenueJumpWarningPct}%.`,
        recommendedInterpretation: crossesScaleAnomaly
          ? 'Do not interpret as an actual revenue surge — prior-year baseline scale must be verified first.'
          : 'Check whether high percentage growth reflects normal early-stage expansion from a low base or a reporting anomaly.',
      })
    }
  }

  // 3. Missing financial years
  for (const point of series) {
    if (point.reconciliationStatus === 'missing') {
      pushIssue({
        id: `DQ-MISSING-${sanitizeIdPart(point.financialYear)}`,
        category: 'missing_period',
        severity: 'warning',
        nature: 'data_quality_warning',
        title: `Missing annual accounts for ${point.financialYear}`,
        explanation: `No Accounts filing is present for ${point.financialYear} within the covered range. Revenue, profit, margin, and adjacent YoY comparisons are left as null rather than interpolated or set to zero.`,
        affectedPeriod: point.financialYear,
        sourceFilingIds: [],
        supportingValues: { financialYear: point.financialYear },
        rule: 'Continuous financial-year series requires an authoritative Accounts filing per year.',
        recommendedInterpretation:
          'Verify whether accounts were not filed, delayed, or omitted from the exported dataset. Do not assume zero activity.',
      })
    }
  }

  // 4. Equivalent duplicate consolidations & ID conflicts from Phase 3
  for (const dup of input.duplicates) {
    if (dup.status === 'equivalent') {
      pushIssue({
        id: `DQ-DUP-${dup.id}`,
        category: 'duplicate_filing',
        severity: 'info',
        nature: 'informational_event',
        title: `Duplicate filing consolidated (${dup.id})`,
        explanation: `Filing identifier ${dup.id} appeared ${dup.sourceIndices.length} times (source indices ${dup.sourceIndices.join(', ')}) with equivalent normalized content and was consolidated into a single canonical record.`,
        affectedPeriod: null,
        sourceFilingIds: [dup.id],
        supportingValues: {
          sourceIndices: dup.sourceIndices,
          keptSourceIndex: dup.keptSourceIndex,
        },
        rule: 'Consolidate equivalent records sharing an identical filing identifier while preserving all source references.',
        recommendedInterpretation:
          'No financial double-counting occurred; kept as an informational traceability note.',
      })
    } else {
      pushIssue({
        id: `DQ-ID-CONFLICT-${dup.id}`,
        category: 'id_conflict',
        severity: 'error',
        nature: 'unresolved_conflict',
        title: `Conflicting records share filing ID (${dup.id})`,
        explanation: `Filing identifier ${dup.id} appeared ${dup.sourceIndices.length} times with conflicting content in field(s): ${dup.differingFields.join(', ')}. All occurrences were retained for review.`,
        affectedPeriod: null,
        sourceFilingIds: [dup.id],
        supportingValues: {
          sourceIndices: dup.sourceIndices,
          differingFields: dup.differingFields,
        },
        rule: 'Never discard conflicting records sharing an identifier.',
        recommendedInterpretation:
          'Inspect source registry copies to resolve which record is authentic.',
      })
    }
  }

  // 5. Reconciliation issues (revised accounts / unresolved accounts)
  for (const recIssue of input.reconciliation.issues) {
    pushIssue(recIssue)
  }

  // 6. Loan reconciliation issues
  for (const loanIssue of input.loans.issues) {
    pushIssue(loanIssue)
  }

  // 7. Remaining Phase 3 pipeline validation issues (excluding duplicates already mapped above)
  for (const pIssue of input.pipelineIssues) {
    if (
      pIssue.code === 'DUPLICATE_EQUIVALENT_CONSOLIDATED' ||
      pIssue.code === 'DUPLICATE_ID_CONFLICT'
    ) {
      continue
    }
    pushIssue({
      id: `DQ-VAL-${sanitizeIdPart(pIssue.code)}-${sanitizeIdPart(pIssue.recordId ?? pIssue.fieldPath ?? 'DATASET')}`,
      category: 'validation_issue',
      severity: pIssue.severity,
      nature: pIssue.severity === 'info' ? 'informational_event' : 'data_quality_warning',
      title: `Validation issue: ${pIssue.code}`,
      explanation: pIssue.message,
      affectedPeriod: null,
      sourceFilingIds: pIssue.recordId ? [pIssue.recordId] : [],
      supportingValues: {
        fieldPath: pIssue.fieldPath ?? null,
        sourceIndices: pIssue.sourceIndices ?? [],
      },
      rule: 'Schema and normalization validation rules (Phase 3).',
      recommendedInterpretation:
        'Review raw record content; invalid records are excluded from calculations without altering valid records.',
    })
  }

  return {
    issues,
    suspiciousYears,
    issueIdsByYear,
    thresholds,
  }
}
