import { z } from 'zod'
import {
  FILING_CATEGORIES,
  cloneUnknown,
  type FilingCategory,
  type ProcessingIssue,
  type RawDataset,
  type RawFiling,
  type SourceRef,
} from './types.ts'

const nonEmptyStringSchema = z.string().trim().min(1, 'Must be a non-empty string.')
const finiteNumberSchema = z.number().finite('Must be a finite number.')
const nonNegativeIntSchema = finiteNumberSchema
  .int('Must be an integer.')
  .min(0, 'Must be zero or greater.')
const optionalNoteSchema = z.string().optional()
const optionalNullableStringSchema = z.string().nullable().optional()

const datasetRootSchema = z.looseObject({
  company: nonEmptyStringSchema,
  note: optionalNoteSchema,
  filings: z.array(z.unknown()),
})

const filingBaseSchema = {
  id: nonEmptyStringSchema,
  filed: nonEmptyStringSchema,
  note: optionalNoteSchema,
}

const incorporationSchema = z.looseObject({
  ...filingBaseSchema,
  form: z.literal('Incorporation'),
  financial_year: optionalNullableStringSchema,
  directors: z.array(nonEmptyStringSchema).min(1, 'At least one director is required.'),
  capital_inr: finiteNumberSchema,
})

const accountsSchema = z.looseObject({
  ...filingBaseSchema,
  form: z.literal('Accounts'),
  financial_year: nonEmptyStringSchema,
  unit: nonEmptyStringSchema,
  revenue: finiteNumberSchema,
  profit: finiteNumberSchema,
})

const annualReturnSchema = z.looseObject({
  ...filingBaseSchema,
  form: z.literal('Annual return'),
  financial_year: nonEmptyStringSchema,
  shareholders: nonNegativeIntSchema,
})

const shareAllotmentSchema = z.looseObject({
  ...filingBaseSchema,
  form: z.literal('Share allotment'),
  financial_year: optionalNullableStringSchema,
  shares: nonNegativeIntSchema,
  raised_inr: finiteNumberSchema,
})

const loanRegisteredSchema = z.looseObject({
  ...filingBaseSchema,
  form: z.literal('Loan registered'),
  financial_year: optionalNullableStringSchema,
  lender: nonEmptyStringSchema,
  amount_inr: finiteNumberSchema,
})

const loanRepaidSchema = z.looseObject({
  ...filingBaseSchema,
  form: z.literal('Loan repaid'),
  financial_year: optionalNullableStringSchema,
  lender: nonEmptyStringSchema,
  amount_inr: finiteNumberSchema,
})

const directorJoinedSchema = z.looseObject({
  ...filingBaseSchema,
  form: z.literal('Director joined'),
  financial_year: optionalNullableStringSchema,
  name: nonEmptyStringSchema,
})

const directorLeftSchema = z.looseObject({
  ...filingBaseSchema,
  form: z.literal('Director left'),
  financial_year: optionalNullableStringSchema,
  name: nonEmptyStringSchema,
})

const DATASET_KNOWN_KEYS = new Set(['company', 'note', 'filings'])

const CATEGORY_KNOWN_KEYS: Readonly<Record<FilingCategory, ReadonlySet<string>>> = {
  Incorporation: new Set(['id', 'form', 'filed', 'financial_year', 'note', 'directors', 'capital_inr']),
  Accounts: new Set(['id', 'form', 'filed', 'financial_year', 'note', 'unit', 'revenue', 'profit']),
  'Annual return': new Set(['id', 'form', 'filed', 'financial_year', 'note', 'shareholders']),
  'Share allotment': new Set(['id', 'form', 'filed', 'financial_year', 'note', 'shares', 'raised_inr']),
  'Loan registered': new Set(['id', 'form', 'filed', 'financial_year', 'note', 'lender', 'amount_inr']),
  'Loan repaid': new Set(['id', 'form', 'filed', 'financial_year', 'note', 'lender', 'amount_inr']),
  'Director joined': new Set(['id', 'form', 'filed', 'financial_year', 'note', 'name']),
  'Director left': new Set(['id', 'form', 'filed', 'financial_year', 'note', 'name']),
}

const FILING_SCHEMA_BY_CATEGORY = {
  Incorporation: incorporationSchema,
  Accounts: accountsSchema,
  'Annual return': annualReturnSchema,
  'Share allotment': shareAllotmentSchema,
  'Loan registered': loanRegisteredSchema,
  'Loan repaid': loanRepaidSchema,
  'Director joined': directorJoinedSchema,
  'Director left': directorLeftSchema,
} as const

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isSupportedCategory(value: unknown): value is FilingCategory {
  return typeof value === 'string' && (FILING_CATEGORIES as readonly string[]).includes(value)
}

function extractExtraFields(
  obj: Readonly<Record<string, unknown>>,
  knownKeys: ReadonlySet<string>,
): Record<string, unknown> {
  const extras: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(obj)) {
    if (!knownKeys.has(key)) {
      extras[key] = cloneUnknown(value)
    }
  }
  return extras
}

function formatFieldPath(path: readonly PropertyKey[], prefix?: string): string {
  const segments = path.map((segment) => String(segment))
  if (prefix !== undefined && prefix.length > 0) {
    return segments.length > 0 ? `${prefix}.${segments.join('.')}` : prefix
  }
  return segments.join('.')
}

export type DatasetValidationResult =
  | { readonly ok: true; readonly dataset: RawDataset; readonly issues: readonly ProcessingIssue[] }
  | { readonly ok: false; readonly issues: readonly ProcessingIssue[] }

export function validateDatasetRoot(input: unknown): DatasetValidationResult {
  if (!isPlainObject(input)) {
    return {
      ok: false,
      issues: [
        {
          code: 'INVALID_DATASET_ROOT',
          severity: 'fatal',
          scope: 'dataset',
          message: `Dataset root must be a JSON object; received ${input === null ? 'null' : Array.isArray(input) ? 'array' : typeof input}.`,
          fieldPath: '',
        },
      ],
    }
  }

  const parsed = datasetRootSchema.safeParse(input)
  if (!parsed.success) {
    const issues: ProcessingIssue[] = parsed.error.issues.map((issue) => ({
      code: 'INVALID_DATASET_FIELD',
      severity: 'fatal',
      scope: 'dataset',
      message: issue.message,
      fieldPath: formatFieldPath(issue.path),
    }))
    return { ok: false, issues }
  }

  const issues: ProcessingIssue[] = []
  if (parsed.data.filings.length === 0) {
    issues.push({
      code: 'EMPTY_DATASET',
      severity: 'warning',
      scope: 'dataset',
      message: 'Dataset contains zero filing records.',
      fieldPath: 'filings',
    })
  }

  return {
    ok: true,
    dataset: {
      company: parsed.data.company,
      note: parsed.data.note,
      filings: parsed.data.filings.map((item) => cloneUnknown(item)),
      extraFields: extractExtraFields(parsed.data, DATASET_KNOWN_KEYS),
    },
    issues,
  }
}

export type FilingValidationResult =
  | { readonly ok: true; readonly filing: RawFiling; readonly sourceRef: SourceRef }
  | { readonly ok: false; readonly sourceRef: SourceRef; readonly issues: readonly ProcessingIssue[] }

export function validateRawFiling(item: unknown, index: number): FilingValidationResult {
  if (!isPlainObject(item)) {
    const sourceRef: SourceRef = {
      index,
      raw: { value: cloneUnknown(item) },
    }
    return {
      ok: false,
      sourceRef,
      issues: [
        {
          code: 'INVALID_RECORD_TYPE',
          severity: 'error',
          scope: 'record',
          message: `Filing at index ${index} must be an object.`,
          sourceIndices: [index],
          fieldPath: `filings[${index}]`,
          rawValue: cloneUnknown(item),
        },
      ],
    }
  }

  const clonedRaw = cloneUnknown(item)
  const rawId = typeof item.id === 'string' && item.id.trim().length > 0 ? item.id.trim() : undefined
  const sourceRef: SourceRef = {
    index,
    id: rawId,
    raw: clonedRaw,
  }

  const rawForm = item.form
  if (typeof rawForm !== 'string' || rawForm.trim().length === 0) {
    return {
      ok: false,
      sourceRef,
      issues: [
        {
          code: 'MISSING_FILING_CATEGORY',
          severity: 'error',
          scope: 'record',
          message: `Filing at index ${index} is missing a valid "form" category.`,
          recordId: rawId,
          sourceIndices: [index],
          fieldPath: `filings[${index}].form`,
          rawValue: cloneUnknown(rawForm),
        },
      ],
    }
  }

  if (!isSupportedCategory(rawForm)) {
    return {
      ok: false,
      sourceRef,
      issues: [
        {
          code: 'UNSUPPORTED_FILING_CATEGORY',
          severity: 'error',
          scope: 'record',
          message: `Unsupported filing category "${rawForm}".`,
          recordId: rawId,
          sourceIndices: [index],
          fieldPath: `filings[${index}].form`,
          rawValue: rawForm,
        },
      ],
    }
  }

  const schema = FILING_SCHEMA_BY_CATEGORY[rawForm]
  const parsed = schema.safeParse(item)

  if (!parsed.success) {
    const issues: ProcessingIssue[] = parsed.error.issues.map((issue) => ({
      code: 'INVALID_FILING_FIELD',
      severity: 'error',
      scope: 'record',
      message: issue.message,
      recordId: rawId,
      sourceIndices: [index],
      fieldPath: formatFieldPath(issue.path, `filings[${index}]`),
    }))
    return { ok: false, sourceRef, issues }
  }

  const extraFields = extractExtraFields(parsed.data, CATEGORY_KNOWN_KEYS[rawForm])

  switch (parsed.data.form) {
    case 'Incorporation':
      return {
        ok: true,
        sourceRef,
        filing: {
          id: parsed.data.id,
          form: parsed.data.form,
          filed: parsed.data.filed,
          financial_year: parsed.data.financial_year,
          note: parsed.data.note,
          directors: [...parsed.data.directors],
          capital_inr: parsed.data.capital_inr,
          extraFields,
        },
      }
    case 'Accounts':
      return {
        ok: true,
        sourceRef,
        filing: {
          id: parsed.data.id,
          form: parsed.data.form,
          filed: parsed.data.filed,
          financial_year: parsed.data.financial_year,
          note: parsed.data.note,
          unit: parsed.data.unit,
          revenue: parsed.data.revenue,
          profit: parsed.data.profit,
          extraFields,
        },
      }
    case 'Annual return':
      return {
        ok: true,
        sourceRef,
        filing: {
          id: parsed.data.id,
          form: parsed.data.form,
          filed: parsed.data.filed,
          financial_year: parsed.data.financial_year,
          note: parsed.data.note,
          shareholders: parsed.data.shareholders,
          extraFields,
        },
      }
    case 'Share allotment':
      return {
        ok: true,
        sourceRef,
        filing: {
          id: parsed.data.id,
          form: parsed.data.form,
          filed: parsed.data.filed,
          financial_year: parsed.data.financial_year,
          note: parsed.data.note,
          shares: parsed.data.shares,
          raised_inr: parsed.data.raised_inr,
          extraFields,
        },
      }
    case 'Loan registered':
      return {
        ok: true,
        sourceRef,
        filing: {
          id: parsed.data.id,
          form: parsed.data.form,
          filed: parsed.data.filed,
          financial_year: parsed.data.financial_year,
          note: parsed.data.note,
          lender: parsed.data.lender,
          amount_inr: parsed.data.amount_inr,
          extraFields,
        },
      }
    case 'Loan repaid':
      return {
        ok: true,
        sourceRef,
        filing: {
          id: parsed.data.id,
          form: parsed.data.form,
          filed: parsed.data.filed,
          financial_year: parsed.data.financial_year,
          note: parsed.data.note,
          lender: parsed.data.lender,
          amount_inr: parsed.data.amount_inr,
          extraFields,
        },
      }
    case 'Director joined':
      return {
        ok: true,
        sourceRef,
        filing: {
          id: parsed.data.id,
          form: parsed.data.form,
          filed: parsed.data.filed,
          financial_year: parsed.data.financial_year,
          note: parsed.data.note,
          name: parsed.data.name,
          extraFields,
        },
      }
    case 'Director left':
      return {
        ok: true,
        sourceRef,
        filing: {
          id: parsed.data.id,
          form: parsed.data.form,
          filed: parsed.data.filed,
          financial_year: parsed.data.financial_year,
          note: parsed.data.note,
          name: parsed.data.name,
          extraFields,
        },
      }
  }
}
