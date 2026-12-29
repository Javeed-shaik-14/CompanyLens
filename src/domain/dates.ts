import type { NormalizedDate, SupportedDateFormat } from './types.ts'

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const SLASH_DATE_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})$/

export type DateNormalizationResult =
  | { readonly ok: true; readonly value: NormalizedDate }
  | { readonly ok: false; readonly code: string; readonly message: string }

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

function daysInMonth(year: number, month: number): number {
  switch (month) {
    case 1:
    case 3:
    case 5:
    case 7:
    case 8:
    case 10:
    case 12:
      return 31
    case 4:
    case 6:
    case 9:
    case 11:
      return 30
    case 2:
      return isLeapYear(year) ? 29 : 28
    default:
      return 0
  }
}

function pad(value: number, width: number): string {
  return String(value).padStart(width, '0')
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || year < 1900 || year > 2199) {
    return false
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return false
  }
  if (!Number.isInteger(day) || day < 1) {
    return false
  }
  return day <= daysInMonth(year, month)
}

/**
 * Strictly normalizes corporate filing dates without using Date.parse or local timezones.
 *
 * Supported formats (approved Phase 1 Indian corporate filing convention):
 * - YYYY-MM-DD (ISO 8601 calendar date)
 * - DD/MM/YYYY (Indian day-first slash date, e.g. "29/10/2019")
 */
export function normalizeFilingDate(input: unknown): DateNormalizationResult {
  if (typeof input !== 'string') {
    return {
      ok: false,
      code: 'INVALID_DATE_TYPE',
      message: 'Filing date must be a string.',
    }
  }

  const trimmed = input.trim()
  if (trimmed.length === 0) {
    return {
      ok: false,
      code: 'EMPTY_DATE',
      message: 'Filing date cannot be empty.',
    }
  }

  let year: number
  let month: number
  let day: number
  let detectedFormat: SupportedDateFormat

  const isoMatch = ISO_DATE_PATTERN.exec(trimmed)
  const slashMatch = SLASH_DATE_PATTERN.exec(trimmed)

  if (isoMatch !== null) {
    year = Number(isoMatch[1])
    month = Number(isoMatch[2])
    day = Number(isoMatch[3])
    detectedFormat = 'YYYY-MM-DD'
  } else if (slashMatch !== null) {
    day = Number(slashMatch[1])
    month = Number(slashMatch[2])
    year = Number(slashMatch[3])
    detectedFormat = 'DD/MM/YYYY'
  } else {
    return {
      ok: false,
      code: 'UNSUPPORTED_DATE_FORMAT',
      message: `Unsupported or ambiguous date format "${trimmed}". Expected YYYY-MM-DD or DD/MM/YYYY.`,
    }
  }

  if (!isValidCalendarDate(year, month, day)) {
    return {
      ok: false,
      code: 'IMPOSSIBLE_DATE',
      message: `Date "${trimmed}" is not a valid Gregorian calendar date.`,
    }
  }

  const iso = `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`
  return {
    ok: true,
    value: {
      original: input,
      iso,
      detectedFormat,
    },
  }
}
