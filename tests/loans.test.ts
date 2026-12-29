import { describe, expect, it } from 'vitest'
import {
  processFilingsDataset,
  reconcileLoanEvents,
} from '../src/domain/index.ts'

describe('reconcileLoanEvents', () => {
  it('pairs a chronologically valid registration and repayment', () => {
    const pipeline = processFilingsDataset({
      company: 'Loan Co',
      filings: [
        { id: 'L1', form: 'Loan registered', filed: '2020-01-10', financial_year: null, lender: 'Alpha Bank', amount_inr: 500000 },
        { id: 'L2', form: 'Loan repaid', filed: '2022-06-30', financial_year: null, lender: 'alpha bank ', amount_inr: 500000 },
      ],
    })
    expect(pipeline.ok).toBe(true)
    if (!pipeline.ok) return

    const loans = reconcileLoanEvents(pipeline.records)
    expect(loans.overallStatus).toBe('clear')
    expect(loans.hasChronologyConflict).toBe(false)
    expect(loans.hasUnresolvedLoans).toBe(false)
    expect(loans.confirmedOutstandingInr).toBe(0)
    expect(loans.pairs[0].status).toBe('repaid')
  })

  it('flags repayment predating registration as chronology_conflict with null outstanding balance', () => {
    const pipeline = processFilingsDataset({
      company: 'Loan Co',
      filings: [
        { id: 'REP', form: 'Loan repaid', filed: '2019-06-30', financial_year: null, lender: 'Test Bank', amount_inr: 1000000 },
        { id: 'REG', form: 'Loan registered', filed: '2020-01-20', financial_year: null, lender: 'Test Bank', amount_inr: 1000000 },
      ],
    })
    expect(pipeline.ok).toBe(true)
    if (!pipeline.ok) return

    const loans = reconcileLoanEvents(pipeline.records)
    expect(loans.overallStatus).toBe('unresolved')
    expect(loans.hasChronologyConflict).toBe(true)
    expect(loans.confirmedOutstandingInr).toBeNull()
    expect(loans.pairs[0].status).toBe('chronology_conflict')
    expect(loans.pairs[0].registration?.filed.iso).toBe('2020-01-20')
    expect(loans.pairs[0].repayment?.filed.iso).toBe('2019-06-30')
    expect(loans.issues.some((i) => i.category === 'loan_chronology')).toBe(true)
  })

  it('never matches unrelated lenders or different amounts', () => {
    const pipeline = processFilingsDataset({
      company: 'Loan Co',
      filings: [
        { id: 'L1', form: 'Loan registered', filed: '2020-01-10', financial_year: null, lender: 'Bank A', amount_inr: 500000 },
        { id: 'L2', form: 'Loan repaid', filed: '2021-01-10', financial_year: null, lender: 'Bank B', amount_inr: 500000 },
      ],
    })
    expect(pipeline.ok).toBe(true)
    if (!pipeline.ok) return

    const loans = reconcileLoanEvents(pipeline.records)
    expect(loans.overallStatus).toBe('unresolved')
    expect(loans.pairs).toHaveLength(2)
    expect(loans.pairs.map((p) => p.status).sort()).toEqual(['registered_open', 'repayment_unmatched'])
    expect(loans.confirmedOutstandingInr).toBeNull()
    expect(loans.issues.some((i) => i.category === 'loan_unmatched')).toBe(true)
  })

  it('marks multiple identical lender+amount candidates as ambiguous without guessing', () => {
    const pipeline = processFilingsDataset({
      company: 'Loan Co',
      filings: [
        { id: 'L1', form: 'Loan registered', filed: '2019-01-10', financial_year: null, lender: 'Bank A', amount_inr: 500000 },
        { id: 'L2', form: 'Loan registered', filed: '2020-01-10', financial_year: null, lender: 'Bank A', amount_inr: 500000 },
        { id: 'L3', form: 'Loan repaid', filed: '2021-01-10', financial_year: null, lender: 'Bank A', amount_inr: 500000 },
      ],
    })
    expect(pipeline.ok).toBe(true)
    if (!pipeline.ok) return

    const loans = reconcileLoanEvents(pipeline.records)
    expect(loans.overallStatus).toBe('unresolved')
    expect(loans.pairs[0].status).toBe('ambiguous')
    expect(loans.pairs[0].outstandingBalanceInr).toBeNull()
    expect(loans.issues.some((i) => i.category === 'loan_ambiguous')).toBe(true)
  })

  it('returns no_loan_filings cleanly when dataset has no loans', () => {
    const loans = reconcileLoanEvents([])
    expect(loans.overallStatus).toBe('no_loan_filings')
    expect(loans.pairs).toHaveLength(0)
  })
})
