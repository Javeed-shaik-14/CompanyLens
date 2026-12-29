import type { NormalizedFinancialYear } from './types.ts'

const FY_PATTERN = /^(?:FY\s*)?(\d{4})\s*[-–]\s*(\d{2}|\d{4})$/i

export type FinancialYearNormalizationResult =
  | { readonly ok: true; readonly value: NormalizedFinancialYear }
  | { readonly ok: false; readonly code: string; readonly message: string }

/**
 * Normalizes an Indian financial-year identifier (April to March) into canonical form "FY YYYY–YY".
 *
 * Accepted forms (case-insensitive optional "FY" prefix, hyphen or en-dash separator):
 * - "2016-17", "2016–17", "FY 2016-17"
 * - "2016-2017", "2016–2017", "FY 2016-2017"
 */
export function normalizeFinancialYear(input: unknown): FinancialYearNormalizationResult {
  if (typeof input !== 'string') {
    return {
      ok: false,
      code: 'INVALID_FINANCIAL_YEAR_TYPE',
      message: 'Financial year must be a string.',
    }
  }

  const trimmed = input.trim()
  if (trimmed.length === 0) {
    return {
      ok: false,
      code: 'EMPTY_FINANCIAL_YEAR',
      message: 'Financial year cannot be empty.',
    }
  }

  const match = FY_PATTERN.exec(trimmed)
  if (match === null) {
    return {
      ok: false,
      code: 'INVALID_FINANCIAL_YEAR_FORMAT',
      message: `Unsupported financial year format "${trimmed}". Expected YYYY-YY or YYYY-YYYY (optional "FY" prefix).`,
    }
  }

  const startYear = Number(match[1])
  const endPart = match[2]

  if (startYear < 1900 || startYear > 2198) {
    return {
      ok: false,
      code: 'INVALID_FINANCIAL_YEAR_RANGE',
      message: `Financial year start ${startYear} is outside supported range (1900–2198).`,
    }
  }

  const expectedEndYear = startYear + 1
  let endYear: number

  if (endPart.length === 4) {
    endYear = Number(endPart)
  } else {
    const endTwoDigits = Number(endPart)
    const expectedTwoDigits = expectedEndYear % 100
    if (endTwoDigits !== expectedTwoDigits) {
      return {
        ok: false,
        code: 'INVALID_FINANCIAL_YEAR_RANGE',
        message: `Financial year "${trimmed}" does not represent a consecutive April–March year (expected end "${String(expectedTwoDigits).padStart(2, '0')}").`,
      }
    }
    endYear = expectedEndYear
  }

  if (endYear !== expectedEndYear) {
    return {
      ok: false,
      code: 'INVALID_FINANCIAL_YEAR_RANGE',
      message: `Financial year "${trimmed}" must span exactly one consecutive year (${startYear}–${expectedEndYear}).`,
    }
  }

  const canonical = `FY ${startYear}–${String(endYear % 100).padStart(2, '0')}`
  return {
    ok: true,
    value: {
      original: input,
      canonical,
      startYear,
      endYear,
    },
  }
}
