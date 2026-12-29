import {
  UNIT_MULTIPLIERS,
  type MonetaryUnit,
  type MonetaryValue,
} from './types.ts'

/**
 * Approved unit aliases (case-insensitive, trimmed).
 * Ambiguous single-letter abbreviations ("l", "c", "k") and foreign currencies are intentionally excluded.
 */
const UNIT_ALIAS_MAP: Readonly<Record<string, MonetaryUnit>> = {
  inr: 'inr',
  rupee: 'inr',
  rupees: 'inr',
  rs: 'inr',
  'rs.': 'inr',
  '₹': 'inr',
  lakh: 'lakhs',
  lakhs: 'lakhs',
  lac: 'lakhs',
  lacs: 'lakhs',
  crore: 'crores',
  crores: 'crores',
  cr: 'crores',
  'cr.': 'crores',
}

const POWER_OF_TEN_EXPONENT: Readonly<Record<MonetaryUnit, number>> = {
  inr: 0,
  lakhs: 5,
  crores: 7,
}

export type UnitResolutionResult =
  | { readonly ok: true; readonly canonicalUnit: MonetaryUnit; readonly originalUnit: string }
  | { readonly ok: false; readonly code: string; readonly message: string }

export type MoneyNormalizationResult =
  | { readonly ok: true; readonly value: MonetaryValue }
  | { readonly ok: false; readonly code: string; readonly message: string }

export interface NormalizeMoneyOptions {
  readonly allowNegative?: boolean
}

export function resolveMonetaryUnit(input: unknown): UnitResolutionResult {
  if (typeof input !== 'string') {
    return {
      ok: false,
      code: 'MISSING_OR_INVALID_UNIT',
      message: 'Monetary unit must be a non-empty string.',
    }
  }

  const normalizedKey = input.trim().toLowerCase()
  if (normalizedKey.length === 0) {
    return {
      ok: false,
      code: 'MISSING_OR_INVALID_UNIT',
      message: 'Monetary unit cannot be empty.',
    }
  }

  const canonicalUnit = UNIT_ALIAS_MAP[normalizedKey]
  if (canonicalUnit === undefined) {
    return {
      ok: false,
      code: 'UNSUPPORTED_MONETARY_UNIT',
      message: `Unsupported monetary unit "${input}". Supported units are INR/rupees, lakhs, and crores.`,
    }
  }

  return { ok: true, canonicalUnit, originalUnit: input }
}

/**
 * Scales a finite decimal number by 10^shift without introducing IEEE-754 binary multiplication artifacts
 * (for example: 1.15 * 100000 yields exactly 115000 instead of 114999.99999999999) and without rounding.
 */
function scaleByPowerOfTen(value: number, shift: number): number {
  if (value === 0) {
    return 0
  }
  if (shift === 0) {
    return Object.is(value, -0) ? 0 : value
  }

  const isNegative = value < 0
  const absStr = Math.abs(value).toString()

  const expIndex = absStr.search(/[eE]/)
  const mantissa = expIndex === -1 ? absStr : absStr.slice(0, expIndex)
  const baseExp = expIndex === -1 ? 0 : Number(absStr.slice(expIndex + 1))

  const dotIndex = mantissa.indexOf('.')
  const digits = dotIndex === -1 ? mantissa : mantissa.slice(0, dotIndex) + mantissa.slice(dotIndex + 1)
  const fracLength = dotIndex === -1 ? 0 : mantissa.length - dotIndex - 1

  const totalExponent = baseExp + shift - fracLength
  const stripped = digits.replace(/^0+/, '') || '0'
  if (stripped === '0') {
    return 0
  }

  let resultStr: string
  if (totalExponent >= 0) {
    resultStr = stripped + '0'.repeat(totalExponent)
  } else {
    const decimalPos = stripped.length + totalExponent
    if (decimalPos > 0) {
      resultStr = `${stripped.slice(0, decimalPos)}.${stripped.slice(decimalPos)}`
    } else {
      resultStr = `0.${'0'.repeat(-decimalPos)}${stripped}`
    }
  }

  const scaled = Number(isNegative ? `-${resultStr}` : resultStr)
  return Object.is(scaled, -0) ? 0 : scaled
}

/**
 * Normalizes a monetary value expressed in an approved unit into Indian rupees (INR).
 * Suspicious values are preserved exactly as reported without correction or rounding.
 */
export function normalizeMoney(
  rawValue: unknown,
  rawUnit: unknown,
  options: NormalizeMoneyOptions = {},
): MoneyNormalizationResult {
  const allowNegative = options.allowNegative ?? false

  const unitResult = resolveMonetaryUnit(rawUnit)
  if (!unitResult.ok) {
    return unitResult
  }

  if (typeof rawValue !== 'number' || !Number.isFinite(rawValue)) {
    return {
      ok: false,
      code: 'INVALID_MONETARY_VALUE',
      message: `Monetary value must be a finite number; received ${typeof rawValue === 'number' ? String(rawValue) : typeof rawValue}.`,
    }
  }

  if (!allowNegative && rawValue < 0) {
    return {
      ok: false,
      code: 'NEGATIVE_MONETARY_VALUE',
      message: `Monetary value ${rawValue} cannot be negative for this field.`,
    }
  }

  const { canonicalUnit, originalUnit } = unitResult
  const multiplier = UNIT_MULTIPLIERS[canonicalUnit]
  const inrValue = scaleByPowerOfTen(rawValue, POWER_OF_TEN_EXPONENT[canonicalUnit])

  if (!Number.isFinite(inrValue)) {
    return {
      ok: false,
      code: 'MONETARY_OVERFLOW',
      message: `Normalized monetary value for ${rawValue} ${canonicalUnit} exceeds finite numeric range.`,
    }
  }

  return {
    ok: true,
    value: {
      originalValue: rawValue,
      originalUnit,
      canonicalUnit,
      multiplier,
      inrValue,
    },
  }
}
