import { describe, expect, it } from 'vitest'
import {
  processFilingsDataset,
  reconcileAnnualAccounts,
} from '../src/domain/index.ts'

describe('reconcileAnnualAccounts', () => {
  it('selects an explicit revision over original, preserves superseded, and computes diff', () => {
    const pipeline = processFilingsDataset({
      company: 'Synthetic Co',
      filings: [
        {
          id: 'A1',
          form: 'Accounts',
          filed: '2022-10-10',
          financial_year: '2021-22',
          unit: 'lakhs',
          revenue: 100,
          profit: 20,
        },
        {
          id: 'A2',
          form: 'Accounts',
          filed: '2022-12-01',
          financial_year: '2021-22',
          unit: 'lakhs',
          revenue: 90,
          profit: 15,
          note: 'Revised',
        },
      ],
    })
    expect(pipeline.ok).toBe(true)
    if (!pipeline.ok) return

    const rec = reconcileAnnualAccounts(pipeline.records)
    expect(rec.rawAccountsCount).toBe(2)
    expect(rec.uniqueAccountsCount).toBe(2)
    expect(rec.selectedAccountsCount).toBe(1)
    expect(rec.unresolvedYears).toHaveLength(0)

    const fy = rec.reconciled[0]
    expect(fy.status).toBe('revised')
    // Chose A2 even though A2 has LOWER revenue and profit than A1
    expect(fy.selected?.id).toBe('A2')
    expect(fy.superseded.map((s) => s.id)).toEqual(['A1'])
    expect(fy.revisionDiff).toEqual({
      baselineFilingId: 'A1',
      selectedFilingId: 'A2',
      revenueDeltaInr: -1000000,
      profitDeltaInr: -500000,
      revenueDeltaPct: -10,
      profitDeltaPct: -25,
    })
    expect(rec.issues.some((i) => i.category === 'revised_accounts')).toBe(true)
  })

  it('selects the latest dated explicit revision when multiple revisions exist', () => {
    const pipeline = processFilingsDataset({
      company: 'Synthetic Co',
      filings: [
        { id: 'A1', form: 'Accounts', filed: '2022-09-01', financial_year: '2021-22', unit: 'inr', revenue: 1000, profit: 100 },
        { id: 'A2', form: 'Accounts', filed: '2022-10-01', financial_year: '2021-22', unit: 'inr', revenue: 1100, profit: 110, note: 'Revised v1' },
        { id: 'A3', form: 'Accounts', filed: '2022-11-01', financial_year: '2021-22', unit: 'inr', revenue: 1200, profit: 120, note: 'Revised v2' },
      ],
    })
    expect(pipeline.ok).toBe(true)
    if (!pipeline.ok) return

    const rec = reconcileAnnualAccounts(pipeline.records)
    expect(rec.reconciled[0].status).toBe('revised')
    expect(rec.reconciled[0].selected?.id).toBe('A3')
    expect(rec.reconciled[0].superseded.map((s) => s.id)).toEqual(['A1', 'A2'])
    expect(rec.reconciled[0].revisionDiff?.baselineFilingId).toBe('A1')
    expect(rec.reconciled[0].revisionDiff?.revenueDeltaInr).toBe(200)
  })

  it('marks same-day competing explicit revisions as unresolved', () => {
    const pipeline = processFilingsDataset({
      company: 'Synthetic Co',
      filings: [
        { id: 'A1', form: 'Accounts', filed: '2022-10-01', financial_year: '2021-22', unit: 'inr', revenue: 1000, profit: 100, note: 'Revised' },
        { id: 'A2', form: 'Accounts', filed: '2022-10-01', financial_year: '2021-22', unit: 'inr', revenue: 1100, profit: 120, note: 'Revised' },
      ],
    })
    expect(pipeline.ok).toBe(true)
    if (!pipeline.ok) return

    const rec = reconcileAnnualAccounts(pipeline.records)
    expect(rec.reconciled[0].status).toBe('unresolved')
    expect(rec.reconciled[0].selected).toBeNull()
    expect(rec.unresolvedYears).toEqual(['FY 2021–22'])
    expect(rec.issues.some((i) => i.category === 'unreconciled_accounts')).toBe(true)
  })

  it('does not guess between multiple unmarked accounts with later date or higher revenue', () => {
    const pipeline = processFilingsDataset({
      company: 'Synthetic Co',
      filings: [
        { id: 'A1', form: 'Accounts', filed: '2022-09-01', financial_year: '2021-22', unit: 'inr', revenue: 1000, profit: 100 },
        { id: 'A2', form: 'Accounts', filed: '2022-12-01', financial_year: '2021-22', unit: 'inr', revenue: 5000, profit: 800 },
      ],
    })
    expect(pipeline.ok).toBe(true)
    if (!pipeline.ok) return

    const rec = reconcileAnnualAccounts(pipeline.records)
    expect(rec.selectedAccountsCount).toBe(0)
    expect(rec.reconciled[0].status).toBe('unresolved')
    expect(rec.reconciled[0].selected).toBeNull()
  })

  it('marks conflicting same-ID records as unresolved and counts raw consolidated duplicates accurately', () => {
    const pipeline = processFilingsDataset({
      company: 'Synthetic Co',
      filings: [
        { id: 'DUP', form: 'Accounts', filed: '29/10/2019', financial_year: '2018-19', unit: 'lakhs', revenue: 10, profit: 1 },
        { id: 'DUP', form: 'Accounts', filed: '2019-10-29', financial_year: '2018-19', unit: 'lakhs', revenue: 10, profit: 1 },
        { id: 'CONF', form: 'Accounts', filed: '2020-10-29', financial_year: '2019-20', unit: 'lakhs', revenue: 20, profit: 2 },
        { id: 'CONF', form: 'Accounts', filed: '2020-10-29', financial_year: '2019-20', unit: 'lakhs', revenue: 25, profit: 2 },
      ],
    })
    expect(pipeline.ok).toBe(true)
    if (!pipeline.ok) return

    const rec = reconcileAnnualAccounts(pipeline.records)
    expect(rec.rawAccountsCount).toBe(4)
    expect(rec.uniqueAccountsCount).toBe(3)
    expect(rec.selectedAccountsCount).toBe(1)
    expect(rec.unresolvedYears).toEqual(['FY 2019–20'])
  })
})
