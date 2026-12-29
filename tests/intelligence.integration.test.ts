import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  buildCompanyIntelligence,
  parseAndProcessFilingsJson,
} from '../src/domain/index.ts'

const DATASET_PATH = resolve(process.cwd(), 'filings.json')

describe('Tarangini Packaging Phase 4 intelligence integration', () => {
  it('reconciles accounts, builds 9-year series, detects anomalies, and preserves full traceability', () => {
    const rawJson = readFileSync(DATASET_PATH, 'utf-8')
    const pipeline = parseAndProcessFilingsJson(rawJson)
    const built = buildCompanyIntelligence(pipeline)
    expect(built.ok).toBe(true)
    if (!built.ok) return

    const { intelligence } = built
    expect(intelligence.company).toBe('Tarangini Packaging Private Limited')
    expect(intelligence.sourceTraceabilityCount).toBe(19)

    // Reconciliation counts
    expect(intelligence.reconciliation.rawAccountsCount).toBe(10)
    expect(intelligence.reconciliation.uniqueAccountsCount).toBe(9)
    expect(intelligence.reconciliation.selectedAccountsCount).toBe(8)
    expect(intelligence.reconciliation.unresolvedYears).toEqual([])

    // FY 2021-22 revision comparison (S1171 selected over S1166)
    const fy2122 = intelligence.reconciliation.reconciled.find(
      (r) => r.financialYear.canonical === 'FY 2021–22',
    )
    expect(fy2122?.selected?.id).toBe('S1171')
    expect(fy2122?.superseded.map((s) => s.id)).toEqual(['S1166'])
    expect(fy2122?.revisionDiff).toMatchObject({
      baselineFilingId: 'S1166',
      selectedFilingId: 'S1171',
      revenueDeltaInr: 1000000,
      profitDeltaInr: -170000,
    })

    // 9-year continuous series with exact independently calculated figures
    expect(intelligence.financialSeries).toHaveLength(9)
    expect(intelligence.summary.availableYearsCount).toBe(8)
    expect(intelligence.summary.missingYearsCount).toBe(1)
    expect(intelligence.summary.missingYears).toEqual(['FY 2020–21'])
    expect(intelligence.summary.coveragePct).toBeCloseTo(88.8888888889, 8)

    const byYear = new Map(intelligence.financialSeries.map((p) => [p.financialYear, p]))
    expect(byYear.get('FY 2016–17')).toMatchObject({ selectedFilingId: 'S1014', revenueInr: 1840000, profitInr: -310000 })
    expect(byYear.get('FY 2017–18')).toMatchObject({ selectedFilingId: 'S1042', revenueInr: 9640000, profitInr: 410000, profitLossTransition: 'loss_to_profit' })
    expect(byYear.get('FY 2018–19')).toMatchObject({ selectedFilingId: 'S1081', revenueInr: 21470000, profitInr: 1820000 })
    expect(byYear.get('FY 2019–20')).toMatchObject({ selectedFilingId: 'S1129', revenueInr: 19830000, profitInr: -2260000, profitLossTransition: 'profit_to_loss' })
    expect(byYear.get('FY 2020–21')).toMatchObject({ selectedFilingId: null, revenueInr: null, profitInr: null, reconciliationStatus: 'missing' })
    expect(byYear.get('FY 2021–22')).toMatchObject({ selectedFilingId: 'S1171', revenueInr: 41290000, profitInr: 2980000, yoyRevenueGrowthPct: null })
    expect(byYear.get('FY 2022–23')).toMatchObject({ selectedFilingId: 'S1204', revenueInr: 63800000, profitInr: 5400000 })
    expect(byYear.get('FY 2023–24')).toMatchObject({ selectedFilingId: 'S1239', revenueInr: 891000, profitInr: 77000, isSuspicious: true })
    expect(byYear.get('FY 2024–25')).toMatchObject({ selectedFilingId: 'S1266', revenueInr: 112460000, profitInr: 10230000, isSuspicious: false, growthDistortedBySuspiciousBase: true })

    // Independently verified YoY percentages around S1239
    expect(byYear.get('FY 2023–24')?.yoyRevenueGrowthPct).toBeCloseTo(-98.6034482759, 6)
    expect(byYear.get('FY 2024–25')?.yoyRevenueGrowthPct).toBeCloseTo(12521.77328844, 6)

    // Latest metrics
    expect(intelligence.summary.latestFinancialYear).toBe('FY 2024–25')
    expect(intelligence.summary.latestFilingId).toBe('S1266')
    expect(intelligence.summary.latestRevenueInr).toBe(112460000)
    expect(intelligence.summary.latestProfitInr).toBe(10230000)
    expect(intelligence.summary.latestProfitMarginPct).toBeCloseTo(9.0965676685, 6)

    // Loan chronology conflict (S1190 predates S1102)
    expect(intelligence.loans.overallStatus).toBe('unresolved')
    expect(intelligence.loans.hasChronologyConflict).toBe(true)
    expect(intelligence.loans.confirmedOutstandingInr).toBeNull()
    expect(intelligence.loans.pairs[0]).toMatchObject({
      status: 'chronology_conflict',
      lender: 'Sample Bank',
      amountInr: 12000000,
    })

    // Corporate events
    expect(intelligence.corporateEvents.incorporationDate).toBe('2016-07-11')
    expect(intelligence.corporateEvents.initialDirectors).toEqual(['Meera Joshi', 'Arvind Rao'])
    expect(intelligence.corporateEvents.totalObservedAllotmentShares).toBe(15000)
    expect(intelligence.corporateEvents.totalObservedAllotmentRaisedInr).toBe(4500000)
    expect(intelligence.corporateEvents.latestObservedShareholders).toMatchObject({
      count: 5,
      financialYear: 'FY 2022–23',
      filingId: 'S1205',
      verifiedCurrent: false,
    })

    // Deterministic repeatability
    const builtAgain = buildCompanyIntelligence(pipeline)
    expect(builtAgain).toEqual(built)
  })

  it('propagates fatal pipeline errors cleanly without throwing', () => {
    const failed = parseAndProcessFilingsJson('{bad')
    const built = buildCompanyIntelligence(failed)
    expect(built.ok).toBe(false)
  })
})
