import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  parseAndProcessFilingsJson,
  type NormalizedAccountsFiling,
} from '../src/domain/index.ts'

const DATASET_PATH = resolve(process.cwd(), 'filings.json')

describe('Tarangini Packaging supplied dataset integration', () => {
  it('validates, normalizes, deduplicates, and preserves traceability for all 19 raw filings', () => {
    const rawJson = readFileSync(DATASET_PATH, 'utf-8')
    const rawParsed = JSON.parse(rawJson) as { filings: Array<{ form: string }> }
    const rawAccountsCount = rawParsed.filings.filter((f) => f.form === 'Accounts').length

    const result = parseAndProcessFilingsJson(rawJson)
    expect(result.ok).toBe(true)
    if (!result.ok) return

    // Dataset metadata & counts
    expect(result.company).toBe('Tarangini Packaging Private Limited')
    expect(result.datasetNote).toBe('This company and every figure are made up.')
    expect(result.stats.rawCount).toBe(19)
    expect(result.stats.validRecordCount).toBe(19)
    expect(result.stats.invalidRecordCount).toBe(0)
    expect(result.stats.uniqueCount).toBe(18)
    expect(result.stats.equivalentDuplicatesRemoved).toBe(1)
    expect(result.stats.idConflictGroups).toBe(0)
    expect(result.stats.idConflictRecordCount).toBe(0)
    expect(rawAccountsCount).toBe(10)

    // Duplicate S1081 consolidated with full source traceability
    expect(result.duplicates).toEqual([
      {
        id: 'S1081',
        status: 'equivalent',
        keptSourceIndex: 6,
        sourceIndices: [6, 7],
        differingFields: [],
      },
    ])

    const s1081 = result.records.find((r) => r.id === 'S1081') as NormalizedAccountsFiling
    expect(s1081).toBeDefined()
    expect(s1081.filed.iso).toBe('2019-10-29')
    expect(s1081.sourceRefs.map((ref) => ref.index)).toEqual([6, 7])
    expect(s1081.sourceRefs.map((ref) => ref.raw.filed)).toEqual(['29/10/2019', '2019-10-29'])
    expect(s1081.revenue.inrValue).toBe(21470000)
    expect(s1081.profit.inrValue).toBe(1820000)

    // All normalized dates strictly use YYYY-MM-DD
    for (const record of result.records) {
      expect(record.filed.iso).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(record.sourceRef.index).toBeGreaterThanOrEqual(0)
      expect(record.sourceRefs.length).toBeGreaterThanOrEqual(1)
    }

    // Both original (S1166) and revised (S1171) FY 2021-22 accounts retained for Phase 4
    const fy2122Accounts = result.records.filter(
      (r): r is NormalizedAccountsFiling =>
        r.form === 'Accounts' && r.financialYear.canonical === 'FY 2021–22',
    )
    expect(fy2122Accounts.map((r) => r.id)).toEqual(['S1166', 'S1171'])
    expect(fy2122Accounts[1].note).toBe('Revised')

    // Missing FY 2020-21 is not fabricated or zero-filled
    const accountYears = result.records
      .filter((r): r is NormalizedAccountsFiling => r.form === 'Accounts')
      .map((r) => r.financialYear.canonical)
    expect(accountYears).not.toContain('FY 2020–21')

    // Suspicious S1239 values are normalized WITHOUT correction
    const s1239 = result.records.find((r) => r.id === 'S1239') as NormalizedAccountsFiling
    expect(s1239).toBeDefined()
    expect(s1239.revenue).toEqual({
      originalValue: 8.91,
      originalUnit: 'lakhs',
      canonicalUnit: 'lakhs',
      multiplier: 100000,
      inrValue: 891000,
    })
    expect(s1239.profit).toEqual({
      originalValue: 0.77,
      originalUnit: 'lakhs',
      canonicalUnit: 'lakhs',
      multiplier: 100000,
      inrValue: 77000,
    })

    // Latest filing S1266 values match independently expected INR totals
    const s1266 = result.records.find((r) => r.id === 'S1266') as NormalizedAccountsFiling
    expect(s1266.revenue.inrValue).toBe(112460000)
    expect(s1266.profit.inrValue).toBe(10230000)

    // Deterministic chronological order leaves loan event anomaly visible (S1190 before S1102)
    const idsInOrder = result.records.map((r) => r.id)
    expect(idsInOrder.indexOf('S1190')).toBeLessThan(idsInOrder.indexOf('S1102'))
  })
})
