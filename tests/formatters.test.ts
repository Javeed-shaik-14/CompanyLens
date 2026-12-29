import { describe, expect, it } from 'vitest'
import {
  formatAxisInr,
  formatCompactInr,
  formatDisplayDate,
  formatExactInr,
  formatPct,
  formatPercentagePoints,
  UNAVAILABLE_LABEL,
} from '../src/utils/formatters.ts'

describe('formatters', () => {
  it('formats exact INR values using Indian grouping and preserves negatives', () => {
    expect(formatExactInr(112460000)).toBe('₹11,24,60,000')
    expect(formatExactInr(-310000)).toBe('-₹3,10,000')
    expect(formatExactInr(0)).toBe('₹0')
    expect(formatExactInr(null)).toBe(UNAVAILABLE_LABEL)
    expect(formatExactInr(Number.NaN)).toBe(UNAVAILABLE_LABEL)
  })

  it('formats compact crore/lakh values cleanly', () => {
    expect(formatCompactInr(112460000)).toBe('₹11.25 Cr')
    expect(formatCompactInr(891000)).toBe('₹8.91 L')
    expect(formatCompactInr(-2260000)).toBe('-₹22.60 L')
    expect(formatCompactInr(77000)).toBe('₹77,000')
    expect(formatCompactInr(undefined)).toBe(UNAVAILABLE_LABEL)
  })

  it('formats axis labels concisely', () => {
    expect(formatAxisInr(0)).toBe('₹0')
    expect(formatAxisInr(10000000)).toBe('₹1 Cr')
    expect(formatAxisInr(25000000)).toBe('₹2.5 Cr')
    expect(formatAxisInr(500000)).toBe('₹5 L')
  })

  it('formats percentages, percentage points, and ISO dates without timezone shifts', () => {
    expect(formatPct(9.096567)).toBe('9.10%')
    expect(formatPct(12521.7732, { signed: true })).toBe('+12,521.77%')
    expect(formatPct(-98.6034, { signed: true })).toBe('-98.60%')
    expect(formatPct(null)).toBe(UNAVAILABLE_LABEL)

    expect(formatPercentagePoints(0.4545)).toBe('+0.45 pp')
    expect(formatPercentagePoints(-19.8738)).toBe('-19.87 pp')
    expect(formatPercentagePoints(null)).toBe(UNAVAILABLE_LABEL)

    expect(formatDisplayDate('2019-10-29')).toBe('29 Oct 2019')
    expect(formatDisplayDate('2020-01-01')).toBe('1 Jan 2020')
    expect(formatDisplayDate(null)).toBe(UNAVAILABLE_LABEL)
  })

  it('handles edge numeric values cleanly without misleading formatting', () => {
    expect(formatExactInr(0.12)).toBe('₹0.12')
    expect(formatPct(0, { signed: true })).toBe('0.00%')
    expect(formatPercentagePoints(0)).toBe('0.00 pp')
    expect(formatCompactInr(0)).toBe('₹0')
  })
})
