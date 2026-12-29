import { describe, expect, it } from 'vitest'
import {
  buildCorporateEventSummary,
  processFilingsDataset,
} from '../src/domain/index.ts'

describe('buildCorporateEventSummary', () => {
  it('extracts governance and capital observations without claiming unverified current status', () => {
    const pipeline = processFilingsDataset({
      company: 'Generic Pvt Ltd',
      filings: [
        { id: 'E1', form: 'Incorporation', filed: '2018-04-01', financial_year: null, directors: ['Priya', 'Rohan'], capital_inr: 200000 },
        { id: 'E2', form: 'Share allotment', filed: '2019-06-15', financial_year: null, shares: 5000, raised_inr: 1500000 },
        { id: 'E3', form: 'Annual return', filed: '2020-11-20', financial_year: '2019-20', shareholders: 3 },
        { id: 'E4', form: 'Director left', filed: '2021-02-01', financial_year: null, name: 'Rohan' },
        { id: 'E5', form: 'Director joined', filed: '2021-02-01', financial_year: null, name: 'Neha' },
        { id: 'E6', form: 'Annual return', filed: '2023-11-20', financial_year: '2022-23', shareholders: 7 },
      ],
    })
    expect(pipeline.ok).toBe(true)
    if (!pipeline.ok) return

    const summary = buildCorporateEventSummary(pipeline.records)
    expect(summary.incorporationDate).toBe('2018-04-01')
    expect(summary.initialDirectors).toEqual(['Priya', 'Rohan'])
    expect(summary.initialCapitalInr).toBe(200000)
    expect(summary.totalObservedAllotmentShares).toBe(5000)
    expect(summary.totalObservedAllotmentRaisedInr).toBe(1500000)
    expect(summary.directorEvents).toEqual([
      { date: '2021-02-01', action: 'left', name: 'Rohan', filingId: 'E4' },
      { date: '2021-02-01', action: 'joined', name: 'Neha', filingId: 'E5' },
    ])
    expect(summary.latestObservedShareholders).toEqual({
      count: 7,
      financialYear: 'FY 2022–23',
      filingId: 'E6',
      date: '2023-11-20',
      verifiedCurrent: false,
    })
    expect(summary.events).toHaveLength(6)
  })
})
