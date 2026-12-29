import type {
  DuplicateGroupInfo,
  IssueSeverity,
  NormalizedAccountsFiling,
  NormalizedFinancialYear,
  NormalizedLoanRegisteredFiling,
  NormalizedLoanRepaidFiling,
  ProcessingIssue,
  ProcessingStats,
  SourceRef,
} from './types.ts'

export type ReconciliationStatus = 'reported' | 'revised' | 'unresolved'

export interface AccountRevisionDiff {
  readonly baselineFilingId: string
  readonly selectedFilingId: string
  readonly revenueDeltaInr: number
  readonly profitDeltaInr: number
  readonly revenueDeltaPct: number | null
  readonly profitDeltaPct: number | null
}

export interface ReconciledAccount {
  readonly financialYear: NormalizedFinancialYear
  readonly status: ReconciliationStatus
  readonly selected: NormalizedAccountsFiling | null
  readonly candidates: readonly NormalizedAccountsFiling[]
  readonly superseded: readonly NormalizedAccountsFiling[]
  readonly revisionDiff: AccountRevisionDiff | null
  readonly reason: string
  readonly sourceFilingIds: readonly string[]
}

export type DataQualityCategory =
  | 'missing_period'
  | 'duplicate_filing'
  | 'revised_accounts'
  | 'id_conflict'
  | 'unreconciled_accounts'
  | 'revenue_anomaly'
  | 'scale_inconsistency'
  | 'loan_chronology'
  | 'loan_unmatched'
  | 'loan_ambiguous'
  | 'validation_issue'

export type DataQualityNature =
  | 'data_quality_warning'
  | 'informational_event'
  | 'unresolved_conflict'

export interface DataQualityIssue {
  readonly id: string
  readonly category: DataQualityCategory
  readonly severity: IssueSeverity
  readonly nature: DataQualityNature
  readonly title: string
  readonly explanation: string
  readonly affectedPeriod: string | null
  readonly sourceFilingIds: readonly string[]
  readonly supportingValues: Readonly<Record<string, unknown>>
  readonly rule: string
  readonly recommendedInterpretation: string
}

export interface AccountsReconciliationResult {
  readonly reconciled: readonly ReconciledAccount[]
  readonly selectedAccounts: readonly NormalizedAccountsFiling[]
  readonly supersededAccounts: readonly NormalizedAccountsFiling[]
  readonly unresolvedYears: readonly string[]
  readonly rawAccountsCount: number
  readonly uniqueAccountsCount: number
  readonly selectedAccountsCount: number
  readonly issues: readonly DataQualityIssue[]
}

export type DataStateFlag =
  | 'reported'
  | 'revised'
  | 'missing'
  | 'unresolved'
  | 'suspicious'

export type ProfitLossTransition =
  | 'profit_to_loss'
  | 'loss_to_profit'
  | 'continued_profit'
  | 'continued_loss'
  | 'breakeven_to_profit'
  | 'breakeven_to_loss'
  | 'profit_to_breakeven'
  | 'loss_to_breakeven'
  | 'continued_breakeven'
  | 'not_applicable'

export interface FinancialYearPoint {
  readonly financialYear: string
  readonly startYear: number
  readonly endYear: number
  readonly states: readonly DataStateFlag[]
  readonly reconciliationStatus: ReconciliationStatus | 'missing'
  readonly selectedFilingId: string | null
  readonly supersededFilingIds: readonly string[]
  readonly revenueInr: number | null
  readonly profitInr: number | null
  readonly profitMarginPct: number | null
  readonly yoyRevenueGrowthPct: number | null
  readonly yoyProfitGrowthPct: number | null
  readonly marginChangePp: number | null
  readonly profitLossTransition: ProfitLossTransition
  readonly isSuspicious: boolean
  readonly growthDistortedBySuspiciousBase: boolean
  readonly issueIds: readonly string[]
  readonly sourceRefs: readonly SourceRef[]
  readonly reconciliationReason: string
}

export interface RevenueExtreme {
  readonly financialYear: string
  readonly filingId: string
  readonly amountInr: number
  readonly isSuspicious: boolean
}

export interface RevenueCagrMetric {
  readonly startYear: string
  readonly endYear: string
  readonly startFilingId: string
  readonly endFilingId: string
  readonly periods: number
  readonly cagrPct: number
  readonly includesSuspiciousEndpoints: boolean
}

export interface FinancialSummaryMetrics {
  readonly latestFinancialYear: string | null
  readonly latestFilingId: string | null
  readonly latestRevenueInr: number | null
  readonly latestProfitInr: number | null
  readonly latestProfitMarginPct: number | null
  readonly latestIsSuspicious: boolean
  readonly latestYoyRevenueGrowthPct: number | null
  readonly latestYoyProfitGrowthPct: number | null
  readonly latestMarginChangePp: number | null
  readonly latestGrowthDistortedBySuspiciousBase: boolean
  readonly latestProfitLossTransition: ProfitLossTransition
  readonly highestRevenue: RevenueExtreme | null
  readonly lowestRevenue: RevenueExtreme | null
  readonly profitableYears: readonly string[]
  readonly lossMakingYears: readonly string[]
  readonly breakevenYears: readonly string[]
  readonly totalYearsInSeries: number
  readonly availableYearsCount: number
  readonly missingYearsCount: number
  readonly missingYears: readonly string[]
  readonly coverageRatio: number | null
  readonly coveragePct: number | null
  readonly revenueCagr: RevenueCagrMetric | null
  readonly affectedBySuspiciousValues: boolean
  readonly calculationNotes: readonly string[]
}

export interface AnomalyThresholds {
  readonly revenueDropWarningPct: number
  readonly revenueJumpWarningPct: number
  readonly scaleDiscrepancyRatio: number
  readonly minScaleComparisonRevenueInr: number
  readonly status: 'approved_default' | 'custom_configured'
}

export type LoanMatchStatus =
  | 'repaid'
  | 'registered_open'
  | 'repayment_unmatched'
  | 'chronology_conflict'
  | 'ambiguous'

export interface LoanPair {
  readonly pairId: string
  readonly status: LoanMatchStatus
  readonly lender: string | null
  readonly amountInr: number | null
  readonly registration: NormalizedLoanRegisteredFiling | null
  readonly repayment: NormalizedLoanRepaidFiling | null
  readonly candidateRegistrations: readonly NormalizedLoanRegisteredFiling[]
  readonly candidateRepayments: readonly NormalizedLoanRepaidFiling[]
  readonly explanation: string
  readonly sourceFilingIds: readonly string[]
  readonly outstandingBalanceStatus:
    | 'confirmed_repaid'
    | 'reported_registered_unverified'
    | 'unresolved'
  readonly outstandingBalanceInr: number | null
}

export interface LoanReconciliationResult {
  readonly pairs: readonly LoanPair[]
  readonly hasChronologyConflict: boolean
  readonly hasUnresolvedLoans: boolean
  readonly overallStatus: 'clear' | 'open_loans_reported' | 'unresolved' | 'no_loan_filings'
  readonly confirmedOutstandingInr: number | null
  readonly summary: string
  readonly issues: readonly DataQualityIssue[]
}

export type CorporateEventType =
  | 'incorporation'
  | 'share_allotment'
  | 'director_joined'
  | 'director_left'
  | 'annual_return'
  | 'accounts_filed'
  | 'loan_registered'
  | 'loan_repaid'

export interface CorporateEvent {
  readonly id: string
  readonly type: CorporateEventType
  readonly date: string
  readonly financialYear: string | null
  readonly title: string
  readonly description: string
  readonly sourceFilingId: string
  readonly sourceRefs: readonly SourceRef[]
  readonly metadata: Readonly<Record<string, unknown>>
}

export interface DirectorChangeObservation {
  readonly date: string
  readonly action: 'joined' | 'left'
  readonly name: string
  readonly filingId: string
}

export interface ShareAllotmentObservation {
  readonly date: string
  readonly shares: number
  readonly raisedInr: number
  readonly filingId: string
}

export interface ShareholderObservation {
  readonly count: number
  readonly financialYear: string
  readonly filingId: string
  readonly date: string
  readonly verifiedCurrent: false
}

export interface CorporateEventSummary {
  readonly incorporationDate: string | null
  readonly initialDirectors: readonly string[]
  readonly initialCapitalInr: number | null
  readonly directorEvents: readonly DirectorChangeObservation[]
  readonly observedShareAllotments: readonly ShareAllotmentObservation[]
  readonly totalObservedAllotmentShares: number
  readonly totalObservedAllotmentRaisedInr: number
  readonly latestObservedShareholders: ShareholderObservation | null
  readonly events: readonly CorporateEvent[]
  readonly interpretationNotes: readonly string[]
}

export interface CompanyIntelligence {
  readonly company: string
  readonly datasetNote?: string
  readonly processingStats: ProcessingStats
  readonly reconciliation: AccountsReconciliationResult
  readonly financialSeries: readonly FinancialYearPoint[]
  readonly summary: FinancialSummaryMetrics
  readonly loans: LoanReconciliationResult
  readonly corporateEvents: CorporateEventSummary
  readonly dataQualityIssues: readonly DataQualityIssue[]
  readonly anomalyThresholds: AnomalyThresholds
  readonly pipelineIssues: readonly ProcessingIssue[]
  readonly duplicates: readonly DuplicateGroupInfo[]
  readonly sourceTraceabilityCount: number
}

export type IntelligenceBuildResult =
  | { readonly ok: true; readonly intelligence: CompanyIntelligence }
  | { readonly ok: false; readonly issues: readonly ProcessingIssue[] }
