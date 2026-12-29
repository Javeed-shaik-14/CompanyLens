import type { IssueSeverity } from './types.ts'

export type StoryCategory =
  | 'incorporation'
  | 'financial_performance'
  | 'profitability_shift'
  | 'capital_raise'
  | 'governance'
  | 'missing_data'
  | 'reconciliation'
  | 'data_quality'
  | 'loans'
  | 'latest_position'

export type EvidenceKind =
  | 'reported_fact'
  | 'calculated_metric'
  | 'rule_based_observation'
  | 'unresolved_uncertainty'

export interface StoryMetric {
  readonly label: string
  readonly value: string
  readonly rawNumericValue?: number | null
}

export interface StoryInsight {
  readonly id: string
  readonly order: number
  readonly title: string
  readonly summary: string
  readonly category: StoryCategory
  readonly severity: IssueSeverity
  readonly evidenceKind: EvidenceKind
  readonly periods: readonly string[]
  readonly filingIds: readonly string[]
  readonly issueIds: readonly string[]
  readonly metrics: readonly StoryMetric[]
  readonly limitation: string | null
}

export interface CompanyStory {
  readonly company: string
  readonly headline: string
  readonly executiveSummary: string
  readonly coverageLabel: string
  readonly insights: readonly StoryInsight[]
  readonly keyLimitations: readonly string[]
}
