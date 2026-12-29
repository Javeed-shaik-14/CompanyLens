export const FILING_CATEGORIES = [
  'Incorporation',
  'Accounts',
  'Annual return',
  'Share allotment',
  'Loan registered',
  'Loan repaid',
  'Director joined',
  'Director left',
] as const

export type FilingCategory = (typeof FILING_CATEGORIES)[number]

export const MONETARY_UNITS = ['inr', 'lakhs', 'crores'] as const

export type MonetaryUnit = (typeof MONETARY_UNITS)[number]

export const UNIT_MULTIPLIERS = {
  inr: 1,
  lakhs: 100_000,
  crores: 10_000_000,
} as const satisfies Record<MonetaryUnit, number>

export type UnitMultiplier = (typeof UNIT_MULTIPLIERS)[MonetaryUnit]

export interface MonetaryValue {
  readonly originalValue: number
  readonly originalUnit: string
  readonly canonicalUnit: MonetaryUnit
  readonly multiplier: UnitMultiplier
  readonly inrValue: number
}

export type SupportedDateFormat = 'YYYY-MM-DD' | 'DD/MM/YYYY'

export interface NormalizedDate {
  readonly original: string
  readonly iso: string
  readonly detectedFormat: SupportedDateFormat
}

export interface NormalizedFinancialYear {
  readonly original: string
  readonly canonical: string
  readonly startYear: number
  readonly endYear: number
}

export type IssueSeverity = 'fatal' | 'error' | 'warning' | 'info'

export type IssueScope = 'dataset' | 'record'

export interface ProcessingIssue {
  readonly code: string
  readonly severity: IssueSeverity
  readonly scope: IssueScope
  readonly message: string
  readonly recordId?: string
  readonly sourceIndices?: readonly number[]
  readonly fieldPath?: string
  readonly rawValue?: unknown
}

export interface SourceRef {
  readonly index: number
  readonly id?: string
  readonly raw: Readonly<Record<string, unknown>>
}

export interface RawDataset {
  readonly company: string
  readonly note?: string
  readonly filings: readonly unknown[]
  readonly extraFields: Readonly<Record<string, unknown>>
}

interface RawFilingBase {
  readonly id: string
  readonly form: FilingCategory
  readonly filed: string
  readonly financial_year?: string | null
  readonly note?: string
  readonly extraFields: Readonly<Record<string, unknown>>
}

export interface RawIncorporationFiling extends RawFilingBase {
  readonly form: 'Incorporation'
  readonly directors: readonly string[]
  readonly capital_inr: number
}

export interface RawAccountsFiling extends RawFilingBase {
  readonly form: 'Accounts'
  readonly financial_year: string
  readonly unit: string
  readonly revenue: number
  readonly profit: number
}

export interface RawAnnualReturnFiling extends RawFilingBase {
  readonly form: 'Annual return'
  readonly financial_year: string
  readonly shareholders: number
}

export interface RawShareAllotmentFiling extends RawFilingBase {
  readonly form: 'Share allotment'
  readonly shares: number
  readonly raised_inr: number
}

export interface RawLoanRegisteredFiling extends RawFilingBase {
  readonly form: 'Loan registered'
  readonly lender: string
  readonly amount_inr: number
}

export interface RawLoanRepaidFiling extends RawFilingBase {
  readonly form: 'Loan repaid'
  readonly lender: string
  readonly amount_inr: number
}

export interface RawDirectorJoinedFiling extends RawFilingBase {
  readonly form: 'Director joined'
  readonly name: string
}

export interface RawDirectorLeftFiling extends RawFilingBase {
  readonly form: 'Director left'
  readonly name: string
}

export type RawFiling =
  | RawIncorporationFiling
  | RawAccountsFiling
  | RawAnnualReturnFiling
  | RawShareAllotmentFiling
  | RawLoanRegisteredFiling
  | RawLoanRepaidFiling
  | RawDirectorJoinedFiling
  | RawDirectorLeftFiling

interface NormalizedFilingBase {
  readonly id: string
  readonly form: FilingCategory
  readonly filed: NormalizedDate
  readonly financialYear: NormalizedFinancialYear | null
  readonly note?: string
  readonly sourceRef: SourceRef
  readonly sourceRefs: readonly SourceRef[]
  readonly extraFields: Readonly<Record<string, unknown>>
  readonly hasIdConflict: boolean
}

export interface NormalizedIncorporationFiling extends NormalizedFilingBase {
  readonly form: 'Incorporation'
  readonly financialYear: NormalizedFinancialYear | null
  readonly directors: readonly string[]
  readonly capital: MonetaryValue
}

export interface NormalizedAccountsFiling extends NormalizedFilingBase {
  readonly form: 'Accounts'
  readonly financialYear: NormalizedFinancialYear
  readonly revenue: MonetaryValue
  readonly profit: MonetaryValue
}

export interface NormalizedAnnualReturnFiling extends NormalizedFilingBase {
  readonly form: 'Annual return'
  readonly financialYear: NormalizedFinancialYear
  readonly shareholders: number
}

export interface NormalizedShareAllotmentFiling extends NormalizedFilingBase {
  readonly form: 'Share allotment'
  readonly financialYear: NormalizedFinancialYear | null
  readonly shares: number
  readonly raised: MonetaryValue
}

export interface NormalizedLoanRegisteredFiling extends NormalizedFilingBase {
  readonly form: 'Loan registered'
  readonly financialYear: NormalizedFinancialYear | null
  readonly lender: string
  readonly amount: MonetaryValue
}

export interface NormalizedLoanRepaidFiling extends NormalizedFilingBase {
  readonly form: 'Loan repaid'
  readonly financialYear: NormalizedFinancialYear | null
  readonly lender: string
  readonly amount: MonetaryValue
}

export interface NormalizedDirectorJoinedFiling extends NormalizedFilingBase {
  readonly form: 'Director joined'
  readonly financialYear: NormalizedFinancialYear | null
  readonly name: string
}

export interface NormalizedDirectorLeftFiling extends NormalizedFilingBase {
  readonly form: 'Director left'
  readonly financialYear: NormalizedFinancialYear | null
  readonly name: string
}

export type NormalizedFiling =
  | NormalizedIncorporationFiling
  | NormalizedAccountsFiling
  | NormalizedAnnualReturnFiling
  | NormalizedShareAllotmentFiling
  | NormalizedLoanRegisteredFiling
  | NormalizedLoanRepaidFiling
  | NormalizedDirectorJoinedFiling
  | NormalizedDirectorLeftFiling

export interface DuplicateGroupInfo {
  readonly id: string
  readonly status: 'equivalent' | 'conflict'
  readonly keptSourceIndex: number
  readonly sourceIndices: readonly number[]
  readonly differingFields: readonly string[]
}

export interface ProcessingStats {
  readonly rawCount: number
  readonly validRecordCount: number
  readonly invalidRecordCount: number
  readonly uniqueCount: number
  readonly equivalentDuplicatesRemoved: number
  readonly idConflictGroups: number
  readonly idConflictRecordCount: number
  readonly categoryCounts: Readonly<Record<FilingCategory, number>>
}

export type PipelineResult =
  | {
      readonly ok: true
      readonly company: string
      readonly datasetNote?: string
      readonly extraDatasetFields: Readonly<Record<string, unknown>>
      readonly records: readonly NormalizedFiling[]
      readonly invalidRecords: readonly SourceRef[]
      readonly issues: readonly ProcessingIssue[]
      readonly duplicates: readonly DuplicateGroupInfo[]
      readonly stats: ProcessingStats
    }
  | {
      readonly ok: false
      readonly records: readonly []
      readonly invalidRecords: readonly SourceRef[]
      readonly issues: readonly ProcessingIssue[]
      readonly duplicates: readonly []
      readonly stats: ProcessingStats
    }

export function createEmptyCategoryCounts(): Record<FilingCategory, number> {
  return {
    Incorporation: 0,
    Accounts: 0,
    'Annual return': 0,
    'Share allotment': 0,
    'Loan registered': 0,
    'Loan repaid': 0,
    'Director joined': 0,
    'Director left': 0,
  }
}

export function cloneUnknown<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneUnknown(item)) as T
  }
  const result: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value)) {
    result[key] = cloneUnknown(entry)
  }
  return result as T
}
