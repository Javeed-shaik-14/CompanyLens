import { describe, expect, it } from 'vitest'
import { isLeapYear, normalizeFilingDate } from '../src/domain/index.ts'

describe('normalizeFilingDate', () => {
  it('accepts valid ISO YYYY-MM-DD dates and preserves original string', () => {
    const result = normalizeFilingDate('2019-10-29')
    expect(result).toEqual({
      ok: true,
      value: {
        original: '2019-10-29',
        iso: '2019-10-29',
        detectedFormat: 'YYYY-MM-DD',
      },
    })
  })

  it('accepts Indian DD/MM/YYYY dates and normalizes to YYYY-MM-DD', () => {
    const result = normalizeFilingDate('29/10/2019')
    expect(result).toEqual({
      ok: true,
      value: {
        original: '29/10/2019',
        iso: '2019-10-29',
        detectedFormat: 'DD/MM/YYYY',
      },
    })
  })

  it('interprets ambiguous slash dates strictly as DD/MM/YYYY (Indian convention)', () => {
    const result = normalizeFilingDate('03/04/2020')
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.iso).toBe('2020-04-03')
      expect(result.value.detectedFormat).toBe('DD/MM/YYYY')
    }
  })

  it('handles leap years and century rules accurately', () => {
    expect(isLeapYear(2020)).toBe(true)
    expect(isLeapYear(2000)).toBe(true)
    expect(isLeapYear(2021)).toBe(false)
    expect(isLeapYear(1900)).toBe(false)

    expect(normalizeFilingDate('2020-02-29')).toMatchObject({
      ok: true,
      value: { iso: '2020-02-29' },
    })
    expect(normalizeFilingDate('29/02/2000')).toMatchObject({
      ok: true,
      value: { iso: '2000-02-29' },
    })
    expect(normalizeFilingDate('2021-02-29')).toMatchObject({
      ok: false,
      code: 'IMPOSSIBLE_DATE',
    })
    expect(normalizeFilingDate('1900-02-29')).toMatchObject({
      ok: false,
      code: 'IMPOSSIBLE_DATE',
    })
  })

  it('rejects impossible calendar dates', () => {
    for (const bad of ['2020-04-31', '2020-00-10', '2020-13-01', '32/01/2020', '10/13/2020']) {
      expect(normalizeFilingDate(bad)).toMatchObject({
        ok: false,
        code: 'IMPOSSIBLE_DATE',
      })
    }
  })

  it('rejects unsupported or ambiguous date formats without guessing', () => {
    for (const bad of [
      '29-10-2019',
      '2019/10/29',
      '29 Oct 2019',
      '2019-1-5',
      '2019-10-29T00:00:00Z',
      '20191029',
    ]) {
      expect(normalizeFilingDate(bad)).toMatchObject({
        ok: false,
        code: 'UNSUPPORTED_DATE_FORMAT',
      })
    }
  })

  it('rejects empty and non-string values', () => {
    expect(normalizeFilingDate('   ')).toMatchObject({ ok: false, code: 'EMPTY_DATE' })
    expect(normalizeFilingDate(null)).toMatchObject({ ok: false, code: 'INVALID_DATE_TYPE' })
    expect(normalizeFilingDate(20191029)).toMatchObject({ ok: false, code: 'INVALID_DATE_TYPE' })
  })
})
