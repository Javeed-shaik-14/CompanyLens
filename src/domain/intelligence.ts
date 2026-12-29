import { buildFinancialSeries, calculateFinancialSummary } from './analytics.ts'
import { detectDataQualityIssues } from './anomalies.ts'
import { buildCorporateEventSummary } from './corporateEvents.ts'
import type {
  AnomalyThresholds,
  IntelligenceBuildResult,
} from './intelligenceTypes.ts'
import { reconcileLoanEvents } from './loans.ts'
import { reconcileAnnualAccounts } from './reconciliation.ts'
import type { PipelineResult } from './types.ts'

export interface BuildIntelligenceOptions {
  readonly anomalyThresholds?: Partial<Omit<AnomalyThresholds, 'status'>>
}

/**
 * Orchestrates the complete deterministic Phase 4 financial intelligence engine
 * from a Phase 3 PipelineResult without mutating inputs or relying on browser/React APIs.
 */
export function buildCompanyIntelligence(
  pipelineResult: PipelineResult,
  options: BuildIntelligenceOptions = {},
): IntelligenceBuildResult {
  if (!pipelineResult.ok) {
    return {
      ok: false,
      issues: pipelineResult.issues,
    }
  }

  const reconciliation = reconcileAnnualAccounts(pipelineResult.records)
  const loans = reconcileLoanEvents(pipelineResult.records)
  const corporateEvents = buildCorporateEventSummary(pipelineResult.records)

  // Pass 1: Build base continuous FY series so anomaly detectors see exact YoY percentages.
  const initialSeries = buildFinancialSeries(reconciliation)
  const anomalyResult = detectDataQualityIssues({
    series: initialSeries,
    reconciliation,
    loans,
    duplicates: pipelineResult.duplicates,
    pipelineIssues: pipelineResult.issues,
    thresholds: options.anomalyThresholds,
  })

  // Pass 2: Rebuild series with suspicious-year flags and linked issue identifiers.
  const financialSeries = buildFinancialSeries(reconciliation, {
    suspiciousYears: anomalyResult.suspiciousYears,
    issueIdsByYear: anomalyResult.issueIdsByYear,
  })

  const summary = calculateFinancialSummary(financialSeries)

  const uniqueSourceIndices = new Set<number>()
  for (const record of pipelineResult.records) {
    for (const ref of record.sourceRefs) {
      uniqueSourceIndices.add(ref.index)
    }
  }
  const sourceTraceabilityCount = uniqueSourceIndices.size

  return {
    ok: true,
    intelligence: {
      company: pipelineResult.company,
      datasetNote: pipelineResult.datasetNote,
      processingStats: pipelineResult.stats,
      reconciliation,
      financialSeries,
      summary,
      loans,
      corporateEvents,
      dataQualityIssues: anomalyResult.issues,
      anomalyThresholds: anomalyResult.thresholds,
      pipelineIssues: pipelineResult.issues,
      duplicates: pipelineResult.duplicates,
      sourceTraceabilityCount,
    },
  }
}
