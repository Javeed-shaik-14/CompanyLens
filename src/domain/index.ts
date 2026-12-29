export {
  FILING_CATEGORIES,
  MONETARY_UNITS,
  UNIT_MULTIPLIERS,
  type DuplicateGroupInfo,
  type FilingCategory,
  type IssueScope,
  type IssueSeverity,
  type MonetaryUnit,
  type MonetaryValue,
  type NormalizedAccountsFiling,
  type NormalizedAnnualReturnFiling,
  type NormalizedDate,
  type NormalizedDirectorJoinedFiling,
  type NormalizedDirectorLeftFiling,
  type NormalizedFiling,
  type NormalizedFinancialYear,
  type NormalizedIncorporationFiling,
  type NormalizedLoanRegisteredFiling,
  type NormalizedLoanRepaidFiling,
  type NormalizedShareAllotmentFiling,
  type PipelineResult,
  type ProcessingIssue,
  type ProcessingStats,
  type RawAccountsFiling,
  type RawAnnualReturnFiling,
  type RawDataset,
  type RawDirectorJoinedFiling,
  type RawDirectorLeftFiling,
  type RawFiling,
  type RawIncorporationFiling,
  type RawLoanRegisteredFiling,
  type RawLoanRepaidFiling,
  type RawShareAllotmentFiling,
  type SourceRef,
  type SupportedDateFormat,
  type UnitMultiplier,
} from './types.ts'

export {
  isLeapYear,
  normalizeFilingDate,
  type DateNormalizationResult,
} from './dates.ts'

export {
  normalizeMoney,
  resolveMonetaryUnit,
  type MoneyNormalizationResult,
  type NormalizeMoneyOptions,
  type UnitResolutionResult,
} from './money.ts'

export {
  normalizeFinancialYear,
  type FinancialYearNormalizationResult,
} from './financialYear.ts'

export {
  validateDatasetRoot,
  validateRawFiling,
  type DatasetValidationResult,
  type FilingValidationResult,
} from './schemas.ts'

export {
  deduplicateNormalizedFilings,
  sortNormalizedFilings,
  type DeduplicationResult,
} from './deduplication.ts'

export {
  parseAndProcessFilingsJson,
  processFilingsDataset,
} from './pipeline.ts'

export {
  reconcileAnnualAccounts,
} from './reconciliation.ts'

export {
  buildFinancialSeries,
  calculateFinancialSummary,
  calculatePercentageGrowth,
  calculateProfitMarginPct,
  calculateRevenueCagr,
  classifyProfitLossTransition,
  formatCanonicalFinancialYear,
  type BuildSeriesOptions,
} from './analytics.ts'

export {
  DEFAULT_ANOMALY_THRESHOLDS,
  detectDataQualityIssues,
  type AnomalyDetectionResult,
  type DetectAnomaliesInput,
} from './anomalies.ts'

export {
  reconcileLoanEvents,
} from './loans.ts'

export {
  buildCorporateEventSummary,
} from './corporateEvents.ts'

export {
  buildCompanyIntelligence,
  type BuildIntelligenceOptions,
} from './intelligence.ts'

export {
  generateCompanyStory,
} from './story.ts'

export type {
  CompanyStory,
  EvidenceKind,
  StoryCategory,
  StoryInsight,
  StoryMetric,
} from './storyTypes.ts'

export type {
  AccountRevisionDiff,
  AccountsReconciliationResult,
  AnomalyThresholds,
  CompanyIntelligence,
  CorporateEvent,
  CorporateEventSummary,
  CorporateEventType,
  DataQualityCategory,
  DataQualityIssue,
  DataQualityNature,
  DataStateFlag,
  DirectorChangeObservation,
  FinancialSummaryMetrics,
  FinancialYearPoint,
  IntelligenceBuildResult,
  LoanMatchStatus,
  LoanPair,
  LoanReconciliationResult,
  ProfitLossTransition,
  ReconciledAccount,
  ReconciliationStatus,
  RevenueCagrMetric,
  RevenueExtreme,
  ShareAllotmentObservation,
  ShareholderObservation,
} from './intelligenceTypes.ts'
