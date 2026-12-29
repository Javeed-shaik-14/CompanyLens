import { normalizeFilingDate } from './dates.ts'
import { deduplicateNormalizedFilings } from './deduplication.ts'
import { normalizeFinancialYear } from './financialYear.ts'
import { normalizeMoney } from './money.ts'
import { validateDatasetRoot, validateRawFiling } from './schemas.ts'
import {
  createEmptyCategoryCounts,
  type NormalizedFiling,
  type NormalizedFinancialYear,
  type PipelineResult,
  type ProcessingIssue,
  type RawFiling,
  type SourceRef,
} from './types.ts'

type RecordNormalizationResult =
  | { readonly ok: true; readonly record: NormalizedFiling }
  | { readonly ok: false; readonly issues: readonly ProcessingIssue[] }

function recordIssue(
  code: string,
  message: string,
  sourceRef: SourceRef,
  fieldPath: string,
  rawValue?: unknown,
): ProcessingIssue {
  return {
    code,
    severity: 'error',
    scope: 'record',
    message,
    recordId: sourceRef.id,
    sourceIndices: [sourceRef.index],
    fieldPath: `filings[${sourceRef.index}].${fieldPath}`,
    rawValue,
  }
}

function normalizeOptionalFinancialYear(
  rawYear: string | null | undefined,
  sourceRef: SourceRef,
  issues: ProcessingIssue[],
): NormalizedFinancialYear | null {
  if (rawYear === undefined || rawYear === null) {
    return null
  }
  const fyResult = normalizeFinancialYear(rawYear)
  if (!fyResult.ok) {
    issues.push(recordIssue(fyResult.code, fyResult.message, sourceRef, 'financial_year', rawYear))
    return null
  }
  return fyResult.value
}

function normalizeSingleFiling(
  filing: RawFiling,
  sourceRef: SourceRef,
): RecordNormalizationResult {
  const issues: ProcessingIssue[] = []

  const dateResult = normalizeFilingDate(filing.filed)
  if (!dateResult.ok) {
    issues.push(recordIssue(dateResult.code, dateResult.message, sourceRef, 'filed', filing.filed))
  }

  switch (filing.form) {
    case 'Incorporation': {
      const fy = normalizeOptionalFinancialYear(filing.financial_year, sourceRef, issues)
      const capitalResult = normalizeMoney(filing.capital_inr, 'inr', { allowNegative: false })
      if (!capitalResult.ok) {
        issues.push(
          recordIssue(capitalResult.code, capitalResult.message, sourceRef, 'capital_inr', filing.capital_inr),
        )
      }
      if (issues.length > 0 || !dateResult.ok || !capitalResult.ok) {
        return { ok: false, issues }
      }
      return {
        ok: true,
        record: {
          id: filing.id,
          form: filing.form,
          filed: dateResult.value,
          financialYear: fy,
          note: filing.note,
          directors: filing.directors,
          capital: capitalResult.value,
          sourceRef,
          sourceRefs: [sourceRef],
          extraFields: filing.extraFields,
          hasIdConflict: false,
        },
      }
    }
    case 'Accounts': {
      const fyResult = normalizeFinancialYear(filing.financial_year)
      if (!fyResult.ok) {
        issues.push(recordIssue(fyResult.code, fyResult.message, sourceRef, 'financial_year', filing.financial_year))
      }
      const revenueResult = normalizeMoney(filing.revenue, filing.unit, { allowNegative: false })
      if (!revenueResult.ok) {
        const fieldPath = revenueResult.code.includes('UNIT') ? 'unit' : 'revenue'
        const rawVal = fieldPath === 'unit' ? filing.unit : filing.revenue
        issues.push(recordIssue(revenueResult.code, revenueResult.message, sourceRef, fieldPath, rawVal))
      }
      const profitResult = normalizeMoney(filing.profit, filing.unit, { allowNegative: true })
      if (!profitResult.ok) {
        const isDuplicateUnitError =
          !revenueResult.ok && revenueResult.code.includes('UNIT') && profitResult.code.includes('UNIT')
        if (!isDuplicateUnitError) {
          const fieldPath = profitResult.code.includes('UNIT') ? 'unit' : 'profit'
          const rawVal = fieldPath === 'unit' ? filing.unit : filing.profit
          issues.push(recordIssue(profitResult.code, profitResult.message, sourceRef, fieldPath, rawVal))
        }
      }
      if (issues.length > 0 || !dateResult.ok || !fyResult.ok || !revenueResult.ok || !profitResult.ok) {
        return { ok: false, issues }
      }
      return {
        ok: true,
        record: {
          id: filing.id,
          form: filing.form,
          filed: dateResult.value,
          financialYear: fyResult.value,
          note: filing.note,
          revenue: revenueResult.value,
          profit: profitResult.value,
          sourceRef,
          sourceRefs: [sourceRef],
          extraFields: filing.extraFields,
          hasIdConflict: false,
        },
      }
    }
    case 'Annual return': {
      const fyResult = normalizeFinancialYear(filing.financial_year)
      if (!fyResult.ok) {
        issues.push(recordIssue(fyResult.code, fyResult.message, sourceRef, 'financial_year', filing.financial_year))
      }
      if (issues.length > 0 || !dateResult.ok || !fyResult.ok) {
        return { ok: false, issues }
      }
      return {
        ok: true,
        record: {
          id: filing.id,
          form: filing.form,
          filed: dateResult.value,
          financialYear: fyResult.value,
          note: filing.note,
          shareholders: filing.shareholders,
          sourceRef,
          sourceRefs: [sourceRef],
          extraFields: filing.extraFields,
          hasIdConflict: false,
        },
      }
    }
    case 'Share allotment': {
      const fy = normalizeOptionalFinancialYear(filing.financial_year, sourceRef, issues)
      const raisedResult = normalizeMoney(filing.raised_inr, 'inr', { allowNegative: false })
      if (!raisedResult.ok) {
        issues.push(
          recordIssue(raisedResult.code, raisedResult.message, sourceRef, 'raised_inr', filing.raised_inr),
        )
      }
      if (issues.length > 0 || !dateResult.ok || !raisedResult.ok) {
        return { ok: false, issues }
      }
      return {
        ok: true,
        record: {
          id: filing.id,
          form: filing.form,
          filed: dateResult.value,
          financialYear: fy,
          note: filing.note,
          shares: filing.shares,
          raised: raisedResult.value,
          sourceRef,
          sourceRefs: [sourceRef],
          extraFields: filing.extraFields,
          hasIdConflict: false,
        },
      }
    }
    case 'Loan registered':
    case 'Loan repaid': {
      const fy = normalizeOptionalFinancialYear(filing.financial_year, sourceRef, issues)
      const amountResult = normalizeMoney(filing.amount_inr, 'inr', { allowNegative: false })
      if (!amountResult.ok) {
        issues.push(
          recordIssue(amountResult.code, amountResult.message, sourceRef, 'amount_inr', filing.amount_inr),
        )
      }
      if (issues.length > 0 || !dateResult.ok || !amountResult.ok) {
        return { ok: false, issues }
      }
      return {
        ok: true,
        record: {
          id: filing.id,
          form: filing.form,
          filed: dateResult.value,
          financialYear: fy,
          note: filing.note,
          lender: filing.lender,
          amount: amountResult.value,
          sourceRef,
          sourceRefs: [sourceRef],
          extraFields: filing.extraFields,
          hasIdConflict: false,
        },
      }
    }
    case 'Director joined':
    case 'Director left': {
      const fy = normalizeOptionalFinancialYear(filing.financial_year, sourceRef, issues)
      if (issues.length > 0 || !dateResult.ok) {
        return { ok: false, issues }
      }
      return {
        ok: true,
        record: {
          id: filing.id,
          form: filing.form,
          filed: dateResult.value,
          financialYear: fy,
          note: filing.note,
          name: filing.name,
          sourceRef,
          sourceRefs: [sourceRef],
          extraFields: filing.extraFields,
          hasIdConflict: false,
        },
      }
    }
  }
}

/**
 * Pure domain processing pipeline:
 * 1. Validate dataset root structure (fatal vs recoverable)
 * 2. Validate individual filing records (preserving valid ones)
 * 3. Normalize dates, monetary values, and financial years strictly
 * 4. Deduplicate equivalent records sharing an ID; retain conflicts
 * 5. Sort deterministically and report traceability + statistics
 */
export function processFilingsDataset(input: unknown): PipelineResult {
  const rootResult = validateDatasetRoot(input)
  if (!rootResult.ok) {
    return {
      ok: false,
      records: [],
      invalidRecords: [],
      issues: rootResult.issues,
      duplicates: [],
      stats: {
        rawCount: 0,
        validRecordCount: 0,
        invalidRecordCount: 0,
        uniqueCount: 0,
        equivalentDuplicatesRemoved: 0,
        idConflictGroups: 0,
        idConflictRecordCount: 0,
        categoryCounts: createEmptyCategoryCounts(),
      },
    }
  }

  const { dataset } = rootResult
  const issues: ProcessingIssue[] = [...rootResult.issues]
  const invalidRecords: SourceRef[] = []
  const normalizedRecords: NormalizedFiling[] = []

  for (let index = 0; index < dataset.filings.length; index += 1) {
    const validationResult = validateRawFiling(dataset.filings[index], index)
    if (!validationResult.ok) {
      invalidRecords.push(validationResult.sourceRef)
      issues.push(...validationResult.issues)
      continue
    }

    const normalizationResult = normalizeSingleFiling(
      validationResult.filing,
      validationResult.sourceRef,
    )
    if (!normalizationResult.ok) {
      invalidRecords.push(validationResult.sourceRef)
      issues.push(...normalizationResult.issues)
      continue
    }

    normalizedRecords.push(normalizationResult.record)
  }

  const dedupResult = deduplicateNormalizedFilings(normalizedRecords)
  issues.push(...dedupResult.issues)

  const categoryCounts = createEmptyCategoryCounts()
  for (const record of dedupResult.records) {
    categoryCounts[record.form] += 1
  }

  return {
    ok: true,
    company: dataset.company,
    datasetNote: dataset.note,
    extraDatasetFields: dataset.extraFields,
    records: dedupResult.records,
    invalidRecords,
    issues,
    duplicates: dedupResult.duplicates,
    stats: {
      rawCount: dataset.filings.length,
      validRecordCount: normalizedRecords.length,
      invalidRecordCount: invalidRecords.length,
      uniqueCount: dedupResult.records.length,
      equivalentDuplicatesRemoved: dedupResult.equivalentDuplicatesRemoved,
      idConflictGroups: dedupResult.idConflictGroups,
      idConflictRecordCount: dedupResult.idConflictRecordCount,
      categoryCounts,
    },
  }
}

/**
 * Parses a raw JSON string safely and runs the pure validation/normalization pipeline.
 */
export function parseAndProcessFilingsJson(rawJson: string): PipelineResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawJson)
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Unknown JSON parse error.'
    return {
      ok: false,
      records: [],
      invalidRecords: [],
      issues: [
        {
          code: 'MALFORMED_JSON',
          severity: 'fatal',
          scope: 'dataset',
          message: `Failed to parse filings JSON: ${detail}`,
        },
      ],
      duplicates: [],
      stats: {
        rawCount: 0,
        validRecordCount: 0,
        invalidRecordCount: 0,
        uniqueCount: 0,
        equivalentDuplicatesRemoved: 0,
        idConflictGroups: 0,
        idConflictRecordCount: 0,
        categoryCounts: createEmptyCategoryCounts(),
      },
    }
  }

  return processFilingsDataset(parsed)
}
