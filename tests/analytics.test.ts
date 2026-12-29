import { describe, expect, it } from 'vitest'
import {
  buildFinancialSeries,
  calculateFinancialSummary,
  calculatePercentageGrowth,
  calculateProfitMarginPct,
  classifyProfitLossTransition,
  processFilingsDataset,
  reconcileAnnualAccounts,
} from '../src/domain/index.ts'

describe('financial analytics', () => {
  it('calculates profit margin safely and returns null for zero or missing revenue', () => {
    expect(calculateProfitMarginPct(10, 100)).toBe(10)
    expect(calculateProfitMarginPct(-25, 100)).toBe(-25)
    expect(calculateProfitMarginPct(10, 0)).toBeNull()
    expect(calculateProfitMarginPct(null, 100)).toBeNull()
    expect(calculateProfitMarginPct(10, null)).toBeNull()
  })

  it('returns null percentage growth for zero/negative baselines and missing values', () => {
    expect(calculatePercentageGrowth(150, 100)).toBe(50)
    expect(calculatePercentageGrowth(50, 100)).toBe(-50)
    expect(calculatePercentageGrowth(100, 0)).toBeNull()
    expect(calculatePercentageGrowth(100, -20)).toBeNull()
    expect(calculatePercentageGrowth(null, 100)).toBeNull()
    expect(calculatePercentageGrowth(100, null)).toBeNull()
  })

  it('classifies all profit/loss transitions explicitly', () => {
    expect(classifyProfitLossTransition(10, 5)).toBe('continued_profit')
    expect(classifyProfitLossTransition(-10, 5)).toBe('profit_to_loss')
    expect(classifyProfitLossTransition(10, -5)).toBe('loss_to_profit')
    expect(classifyProfitLossTransition(-10, -5)).toBe('continued_loss')
    expect(classifyProfitLossTransition(0, 5)).toBe('profit_to_breakeven')
    expect(classifyProfitLossTransition(0, -5)).toBe('loss_to_breakeven')
    expect(classifyProfitLossTransition(5, 0)).toBe('breakeven_to_profit')
    expect(classifyProfitLossTransition(-5, 0)).toBe('breakeven_to_loss')
    expect(classifyProfitLossTransition(0, 0)).toBe('continued_breakeven')
    expect(classifyProfitLossTransition(null, 5)).toBe('not_applicable')
  })

  it('builds continuous FY series with null missing years and no nonconsecutive YoY', () => {
    const pipeline = processFilingsDataset({
      company: 'Gap Co',
      filings: [
        { id: 'G1', form: 'Accounts', filed: '2019-10-01', financial_year: '2018-19', unit: 'inr', revenue: 1000, profit: -100 },
        { id: 'G2', form: 'Accounts', filed: '2021-10-01', financial_year: '2020-21', unit: 'inr', revenue: 4000, profit: 400 },
        { id: 'G3', form: 'Accounts', filed: '2022-10-01', financial_year: '2021-22', unit: 'inr', revenue: 5000, profit: 600 },
      ],
    })
    expect(pipeline.ok).toBe(true)
    if (!pipeline.ok) return

    const rec = reconcileAnnualAccounts(pipeline.records)
    const series = buildFinancialSeries(rec)
    expect(series.map((s) => s.financialYear)).toEqual([
      'FY 2018–19',
      'FY 2019–20',
      'FY 2020–21',
      'FY 2021–22',
    ])

    // Missing FY 2019-20 stays null
    expect(series[1]).toMatchObject({
      reconciliationStatus: 'missing',
      states: ['missing'],
      revenueInr: null,
      profitInr: null,
      profitMarginPct: null,
      yoyRevenueGrowthPct: null,
    })

    // FY 2020-21 must NOT compute YoY growth against nonconsecutive FY 2018-19
    expect(series[2].yoyRevenueGrowthPct).toBeNull()
    expect(series[2].yoyProfitGrowthPct).toBeNull()
    expect(series[2].profitLossTransition).toBe('not_applicable')

    // FY 2021-22 vs FY 2020-21 computes consecutive YoY metrics properly
    expect(series[3].yoyRevenueGrowthPct).toBeCloseTo(25, 10)
    expect(series[3].yoyProfitGrowthPct).toBeCloseTo(50, 10)
    expect(series[3].marginChangePp).toBeCloseTo(2, 10) // 12% - 10%
    expect(series[3].profitLossTransition).toBe('continued_profit')

    const summary = calculateFinancialSummary(series)
    expect(summary.totalYearsInSeries).toBe(4)
    expect(summary.availableYearsCount).toBe(3)
    expect(summary.missingYearsCount).toBe(1)
    expect(summary.coveragePct).toBeCloseTo(75, 10)
    expect(summary.profitableYears).toEqual(['FY 2020–21', 'FY 2021–22'])
    expect(summary.lossMakingYears).toEqual(['FY 2018–19'])
    // CAGR across 3 periods: (5000 / 1000)^(1/3) - 1 ≈ 70.9976%
    expect(summary.revenueCagr?.periods).toBe(3)
    expect(summary.revenueCagr?.cagrPct).toBeCloseTo(70.997594668, 6)
  })
})
