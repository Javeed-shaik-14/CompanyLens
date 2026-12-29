import { describe, expect, it } from 'vitest'
import { normalizeMoney, resolveMonetaryUnit } from '../src/domain/index.ts'

describe('normalizeMoney', () => {
  it('converts INR, lakhs, and crores into exact INR values', () => {
    expect(normalizeMoney(1840000, 'rupees')).toEqual({
      ok: true,
      value: {
        originalValue: 1840000,
        originalUnit: 'rupees',
        canonicalUnit: 'inr',
        multiplier: 1,
        inrValue: 1840000,
      },
    })

    expect(normalizeMoney(96.4, 'lakhs')).toEqual({
      ok: true,
      value: {
        originalValue: 96.4,
        originalUnit: 'lakhs',
        canonicalUnit: 'lakhs',
        multiplier: 100000,
        inrValue: 9640000,
      },
    })

    expect(normalizeMoney(6.38, 'crores')).toEqual({
      ok: true,
      value: {
        originalValue: 6.38,
        originalUnit: 'crores',
        canonicalUnit: 'crores',
        multiplier: 10000000,
        inrValue: 63800000,
      },
    })
  })

  it('supports approved case-insensitive aliases only', () => {
    expect(resolveMonetaryUnit('INR')).toMatchObject({ ok: true, canonicalUnit: 'inr' })
    expect(resolveMonetaryUnit('Rs.')).toMatchObject({ ok: true, canonicalUnit: 'inr' })
    expect(resolveMonetaryUnit('₹')).toMatchObject({ ok: true, canonicalUnit: 'inr' })
    expect(resolveMonetaryUnit(' Lac ')).toMatchObject({ ok: true, canonicalUnit: 'lakhs' })
    expect(resolveMonetaryUnit('Lacs')).toMatchObject({ ok: true, canonicalUnit: 'lakhs' })
    expect(resolveMonetaryUnit('CR')).toMatchObject({ ok: true, canonicalUnit: 'crores' })
    expect(resolveMonetaryUnit('cr.')).toMatchObject({ ok: true, canonicalUnit: 'crores' })
  })

  it('avoids IEEE-754 floating-point drift when scaling decimals', () => {
    expect(normalizeMoney(1.15, 'lakhs')).toMatchObject({
      ok: true,
      value: { inrValue: 115000 },
    })
    expect(normalizeMoney(2.3, 'crores')).toMatchObject({
      ok: true,
      value: { inrValue: 23000000 },
    })
    // Preserves fractional sub-rupee precision without rounding
    expect(normalizeMoney(0.0000012, 'lakhs')).toMatchObject({
      ok: true,
      value: { inrValue: 0.12 },
    })
  })

  it('preserves zero and handles negative values according to allowNegative', () => {
    expect(normalizeMoney(0, 'lakhs')).toMatchObject({
      ok: true,
      value: { inrValue: 0 },
    })
    expect(normalizeMoney(-0, 'inr')).toMatchObject({
      ok: true,
      value: { inrValue: 0 },
    })
    expect(normalizeMoney(-22.6, 'lakhs', { allowNegative: true })).toMatchObject({
      ok: true,
      value: { originalValue: -22.6, inrValue: -2260000 },
    })
    expect(normalizeMoney(-22.6, 'lakhs', { allowNegative: false })).toMatchObject({
      ok: false,
      code: 'NEGATIVE_MONETARY_VALUE',
    })
  })

  it('rejects unsupported units, missing units, and invalid numbers', () => {
    for (const badUnit of ['k', 'thousand', 'million', 'usd', 'l', 'c', 'unknown']) {
      expect(normalizeMoney(10, badUnit)).toMatchObject({
        ok: false,
        code: 'UNSUPPORTED_MONETARY_UNIT',
      })
    }
    expect(normalizeMoney(10, '')).toMatchObject({ ok: false, code: 'MISSING_OR_INVALID_UNIT' })
    expect(normalizeMoney(10, undefined)).toMatchObject({
      ok: false,
      code: 'MISSING_OR_INVALID_UNIT',
    })
    for (const badNum of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, '10', null, undefined]) {
      expect(normalizeMoney(badNum, 'lakhs')).toMatchObject({
        ok: false,
        code: 'INVALID_MONETARY_VALUE',
      })
    }
  })
})
