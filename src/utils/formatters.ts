export const UNAVAILABLE_LABEL = 'Unavailable'

/**
 * Formats an exact INR numeric value using Indian numbering separators (e.g. ₹11,24,60,000).
 */
export function formatExactInr(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return UNAVAILABLE_LABEL
  }
  const abs = Math.abs(value)
  const formatted = abs.toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })
  return `${value < 0 ? '-' : ''}₹${formatted}`
}

/**
 * Formats an INR amount concisely in Indian crore / lakh units for KPIs and chart axes.
 * Always pair with exact INR in tooltips or detail views.
 */
export function formatCompactInr(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return UNAVAILABLE_LABEL
  }
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs >= 10_000_000) {
    return `${sign}₹${(abs / 10_000_000).toFixed(2)} Cr`
  }
  if (abs >= 100_000) {
    return `${sign}₹${(abs / 100_000).toFixed(2)} L`
  }
  return formatExactInr(value)
}

/**
 * Formats a short chart-axis label in lakhs or crores without clutter.
 */
export function formatAxisInr(value: number): string {
  if (!Number.isFinite(value)) return ''
  if (value === 0) return '₹0'
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs >= 10_000_000) {
    const cr = abs / 10_000_000
    return `${sign}₹${Number.isInteger(cr) ? cr : cr.toFixed(1)} Cr`
  }
  if (abs >= 100_000) {
    const l = abs / 100_000
    return `${sign}₹${Number.isInteger(l) ? l : l.toFixed(0)} L`
  }
  return `${sign}₹${abs.toLocaleString('en-IN')}`
}

export function formatPct(
  value: number | null | undefined,
  options: { signed?: boolean; decimals?: number } = {},
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return UNAVAILABLE_LABEL
  }
  const decimals = options.decimals ?? 2
  const signed = options.signed ?? false
  const prefix = signed && value > 0 ? '+' : ''
  const formatted = Math.abs(value).toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
  return `${value < 0 ? '-' : prefix}${formatted}%`
}

export function formatPercentagePoints(
  value: number | null | undefined,
  decimals = 2,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return UNAVAILABLE_LABEL
  }
  const sign = value > 0 ? '+' : value < 0 ? '-' : ''
  return `${sign}${Math.abs(value).toFixed(decimals)} pp`
}

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const

/**
 * Formats a normalized ISO calendar date (YYYY-MM-DD) without timezone shifting.
 */
export function formatDisplayDate(iso: string | null | undefined): string {
  if (!iso) return UNAVAILABLE_LABEL
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return iso
  const monthIdx = Number(match[2]) - 1
  const month = SHORT_MONTHS[monthIdx]
  if (!month) return iso
  return `${Number(match[3])} ${month} ${match[1]}`
}
