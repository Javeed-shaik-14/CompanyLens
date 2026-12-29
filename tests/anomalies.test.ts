import { describe, expect, it } from 'vitest'
import {
  buildCompanyIntelligence,
  DEFAULT_ANOMALY_THRESHOLDS,
  processFilingsDataset,
} from '../src/domain/index.ts'

describe('anomaly detection', () => {
  it('detects a single-year scale trough and marks the subsequent YoY metric as distorted', () => {
    const pipeline = processFilingsDataset({
      company: 'Scale Co',
      filings: [
        { id: 'Y1', form: 'Accounts', filed: '2021-10-01', financial_year: '2020-21', unit: 'crores', revenue: 5, profit: 0.5 },
        { id: 'Y2', form: 'Accounts', filed: '2022-10-01', financial_year: '2021-22', unit: 'lakhs', revenue: 6, profit: 0.6 },
        { id: 'Y3', form: 'Accounts', filed: '2023-10-01', financial_year: '2022-23', unit: 'crores', revenue: 7, profit: 0.7 },
      ],
    })
    const built = buildCompanyIntelligence(pipeline)
    expect(built.ok).toBe(true)
    if (!built.ok) return

    const { intelligence } = built
    expect(intelligence.anomalyThresholds.status).toBe('approved_default')
    expect(intelligence.anomalyThresholds).toEqual(DEFAULT_ANOMALY_THRESHOLDS)

    expect(intelligence.financialSeries[1].isSuspicious).toBe(true)
    expect(intelligence.financialSeries[1].states).toContain('suspicious')
    expect(intelligence.financialSeries[2].isSuspicious).toBe(false)
    expect(intelligence.financialSeries[2].growthDistortedBySuspiciousBase).toBe(true)
    expect(intelligence.dataQualityIssues.some((i) => i.category === 'scale_inconsistency')).toBe(true)
  })

  it('supports custom configurable thresholds', () => {
    const pipeline = processFilingsDataset({
      company: 'Custom Co',
      filings: [
        { id: 'Y1', form: 'Accounts', filed: '2021-10-01', financial_year: '2020-21', unit: 'inr', revenue: 1000000, profit: 100000 },
        { id: 'Y2', form: 'Accounts', filed: '2022-10-01', financial_year: '2021-22', unit: 'inr', revenue: 600000, profit: 50000 },
      ],
    })

    const defaultBuilt = buildCompanyIntelligence(pipeline)
    expect(defaultBuilt.ok).toBe(true)
    if (!defaultBuilt.ok) return
    expect(defaultBuilt.intelligence.dataQualityIssues.some((i) => i.category === 'revenue_anomaly')).toBe(false)

    const strictBuilt = buildCompanyIntelligence(pipeline, {
      anomalyThresholds: { revenueDropWarningPct: -30 },
    })
    expect(strictBuilt.ok).toBe(true)
    if (!strictBuilt.ok) return
    expect(strictBuilt.intelligence.anomalyThresholds.status).toBe('custom_configured')
    expect(strictBuilt.intelligence.dataQualityIssues.some((i) => i.category === 'revenue_anomaly')).toBe(true)
  })
})
