import { describe, expect, it } from 'vitest'
import { normalizeFinancialYear } from '../src/domain/index.ts'

describe('normalizeFinancialYear', () => {
  it('normalizes supported Indian financial year formats into canonical labels', () => {
    expect(normalizeFinancialYear('2016-17')).toEqual({
      ok: true,
      value: {
        original: '2016-17',
        canonical: 'FY 2016–17',
        startYear: 2016,
        endYear: 2017,
      },
    })
    expect(normalizeFinancialYear('2021-2022')).toMatchObject({
      ok: true,
      value: { canonical: 'FY 2021–22', startYear: 2021, endYear: 2022 },
    })
    expect(normalizeFinancialYear('FY 2024–25')).toMatchObject({
      ok: true,
      value: { canonical: 'FY 2024–25', startYear: 2024, endYear: 2025 },
    })
    expect(normalizeFinancialYear('fy 2020-21')).toMatchObject({
      ok: true,
      value: { canonical: 'FY 2020–21', startYear: 2020, endYear: 2021 },
    })
  })

  it('handles century rollover correctly', () => {
    expect(normalizeFinancialYear('1999-00')).toEqual({
      ok: true,
      value: {
        original: '1999-00',
        canonical: 'FY 1999–00',
        startYear: 1999,
        endYear: 2000,
      },
    })
  })

  it('rejects non-consecutive or reversed year ranges', () => {
    for (const bad of ['2016-18', '2016-16', '2017-16', '2016-2018', '2016-2015']) {
      expect(normalizeFinancialYear(bad)).toMatchObject({
        ok: false,
        code: 'INVALID_FINANCIAL_YEAR_RANGE',
      })
    }
  })

  it('rejects malformed, empty, and non-string values', () => {
    expect(normalizeFinancialYear('2016/17')).toMatchObject({
      ok: false,
      code: 'INVALID_FINANCIAL_YEAR_FORMAT',
    })
    expect(normalizeFinancialYear('2016')).toMatchObject({
      ok: false,
      code: 'INVALID_FINANCIAL_YEAR_FORMAT',
    })
    expect(normalizeFinancialYear('   ')).toMatchObject({
      ok: false,
      code: 'EMPTY_FINANCIAL_YEAR',
    })
    expect(normalizeFinancialYear(null)).toMatchObject({
      ok: false,
      code: 'INVALID_FINANCIAL_YEAR_TYPE',
    })
  })
})
