import { describe, expect, it } from 'vitest'
import { processFilingsDataset } from '../src/domain/index.ts'

describe('deduplication and deterministic sorting', () => {
  it('consolidates equivalent normalized duplicates even across raw date and unit formats', () => {
    const result = processFilingsDataset({
      company: 'Example Co',
      filings: [
        {
          id: 'F100',
          form: 'Accounts',
          filed: '29/10/2019',
          financial_year: '2018-19',
          unit: 'lakhs',
          revenue: 100,
          profit: 10,
        },
        {
          id: 'F100',
          form: 'Accounts',
          filed: '2019-10-29',
          financial_year: '2018-2019',
          unit: 'crores',
          revenue: 1,
          profit: 0.1,
        },
      ],
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.stats.rawCount).toBe(2)
    expect(result.stats.uniqueCount).toBe(1)
    expect(result.stats.equivalentDuplicatesRemoved).toBe(1)
    expect(result.stats.idConflictGroups).toBe(0)
    expect(result.records[0].sourceRefs.map((r) => r.index)).toEqual([0, 1])
    expect(result.issues.some((i) => i.code === 'DUPLICATE_EQUIVALENT_CONSOLIDATED')).toBe(true)
  })

  it('retains both records and emits a conflict issue when the same id has conflicting content', () => {
    const result = processFilingsDataset({
      company: 'Example Co',
      filings: [
        {
          id: 'F200',
          form: 'Accounts',
          filed: '2022-10-27',
          financial_year: '2021-22',
          unit: 'lakhs',
          revenue: 400,
          profit: 30,
        },
        {
          id: 'F200',
          form: 'Accounts',
          filed: '2022-10-27',
          financial_year: '2021-22',
          unit: 'lakhs',
          revenue: 450,
          profit: 30,
        },
      ],
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.stats.rawCount).toBe(2)
    expect(result.stats.uniqueCount).toBe(2)
    expect(result.stats.equivalentDuplicatesRemoved).toBe(0)
    expect(result.stats.idConflictGroups).toBe(1)
    expect(result.stats.idConflictRecordCount).toBe(2)
    expect(result.records.every((r) => r.hasIdConflict)).toBe(true)
    expect(result.duplicates[0]).toMatchObject({
      id: 'F200',
      status: 'conflict',
      sourceIndices: [0, 1],
      differingFields: ['revenue_inr'],
    })
    expect(result.issues.some((i) => i.code === 'DUPLICATE_ID_CONFLICT')).toBe(true)
  })

  it('does not deduplicate distinct IDs even when financial values are identical', () => {
    const result = processFilingsDataset({
      company: 'Example Co',
      filings: [
        {
          id: 'F301',
          form: 'Accounts',
          filed: '2022-10-27',
          financial_year: '2021-22',
          unit: 'lakhs',
          revenue: 100,
          profit: 10,
        },
        {
          id: 'F302',
          form: 'Accounts',
          filed: '2022-10-27',
          financial_year: '2021-22',
          unit: 'lakhs',
          revenue: 100,
          profit: 10,
        },
      ],
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.stats.uniqueCount).toBe(2)
    expect(result.stats.equivalentDuplicatesRemoved).toBe(0)
  })

  it('sorts deterministically by filed date, then id, then original source index', () => {
    const result = processFilingsDataset({
      company: 'Example Co',
      filings: [
        { id: 'B002', form: 'Director joined', filed: '2020-05-01', financial_year: null, name: 'B' },
        { id: 'A001', form: 'Director joined', filed: '2020-05-01', financial_year: null, name: 'A' },
        { id: 'C003', form: 'Director left', filed: '2019-01-01', financial_year: null, name: 'C' },
        { id: 'A001', form: 'Director joined', filed: '2020-05-01', financial_year: null, name: 'A2' },
      ],
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.records.map((r) => `${r.id}#${r.sourceRef.index}`)).toEqual([
      'C003#2',
      'A001#1',
      'A001#3',
      'B002#0',
    ])
  })
})
