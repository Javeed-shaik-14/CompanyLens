import { describe, expect, it, vi } from 'vitest'
import {
  parseAndProcessFilingsJson,
  processFilingsDataset,
} from '../src/domain/index.ts'
import { loadFilingsFromUrl } from '../src/utils/loadFilings.ts'

describe('processFilingsDataset and loader', () => {
  it('returns fatal error for invalid dataset root structures', () => {
    for (const badRoot of [null, 'text', 42, [], { filings: [] }, { company: 'Co' }]) {
      const result = processFilingsDataset(badRoot)
      expect(result.ok).toBe(false)
      expect(result.issues.some((i) => i.severity === 'fatal' && i.scope === 'dataset')).toBe(true)
    }
  })

  it('handles empty datasets cleanly with a warning', () => {
    const result = processFilingsDataset({ company: 'Empty Co', filings: [] })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.records).toHaveLength(0)
    expect(result.stats.rawCount).toBe(0)
    expect(result.issues.some((i) => i.code === 'EMPTY_DATASET' && i.severity === 'warning')).toBe(true)
  })

  it('handles malformed JSON cleanly', () => {
    const result = parseAndProcessFilingsJson('{ broken json')
    expect(result.ok).toBe(false)
    expect(result.issues[0]).toMatchObject({
      code: 'MALFORMED_JSON',
      severity: 'fatal',
      scope: 'dataset',
    })
  })

  it('preserves valid records when individual records are invalid or unsupported', () => {
    const result = processFilingsDataset({
      company: 'Mixed Co',
      filings: [
        {
          id: 'VALID-1',
          form: 'Director joined',
          filed: '2021-01-01',
          financial_year: null,
          name: 'Ada Lovelace',
        },
        {
          id: 'UNKNOWN-CAT',
          form: 'Auditor change',
          filed: '2021-02-01',
        },
        {
          id: 'MISSING-FIELDS',
          form: 'Accounts',
          filed: '2021-03-01',
          unit: 'lakhs',
        },
        {
          id: 'BAD-UNIT',
          form: 'Accounts',
          filed: '2021-04-01',
          financial_year: '2020-21',
          unit: 'usd',
          revenue: 50,
          profit: 5,
        },
        'not-an-object',
      ],
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.stats.rawCount).toBe(5)
    expect(result.stats.validRecordCount).toBe(1)
    expect(result.stats.invalidRecordCount).toBe(4)
    expect(result.records).toHaveLength(1)
    expect(result.records[0].id).toBe('VALID-1')
    expect(result.invalidRecords.map((r) => r.index)).toEqual([1, 2, 3, 4])
    expect(result.issues.some((i) => i.code === 'UNSUPPORTED_FILING_CATEGORY')).toBe(true)
    expect(result.issues.some((i) => i.code === 'INVALID_FILING_FIELD')).toBe(true)
    expect(result.issues.some((i) => i.code === 'UNSUPPORTED_MONETARY_UNIT')).toBe(true)
    expect(result.issues.some((i) => i.code === 'INVALID_RECORD_TYPE')).toBe(true)
  })

  it('preserves unknown fields for traceability and does not mutate input', () => {
    const input = {
      company: 'Trace Co',
      source_batch: 'B-2026',
      filings: [
        {
          id: 'T1',
          form: 'Incorporation',
          filed: '2020-01-15',
          financial_year: null,
          directors: ['Alice'],
          capital_inr: 100000,
          registry_ref: 'ROC-99',
        },
      ],
    }
    const snapshot = JSON.stringify(input)
    Object.freeze(input)
    Object.freeze(input.filings)
    Object.freeze(input.filings[0])
    Object.freeze(input.filings[0].directors)

    const result = processFilingsDataset(input)
    expect(JSON.stringify(input)).toBe(snapshot)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.extraDatasetFields).toEqual({ source_batch: 'B-2026' })
    expect(result.records[0].extraFields).toEqual({ registry_ref: 'ROC-99' })
  })

  it('loads valid JSON, HTTP errors, network errors, and malformed JSON via loadFilingsFromUrl', async () => {
    const okFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ company: 'Fetch Co', filings: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    )
    const okResult = await loadFilingsFromUrl('/data/filings.json', okFetch)
    expect(okResult.ok).toBe(true)

    const httpErrFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response('Not found', { status: 404, statusText: 'Not Found' }),
    )
    const httpErrResult = await loadFilingsFromUrl('/data/missing.json', httpErrFetch)
    expect(httpErrResult.ok).toBe(false)
    expect(httpErrResult.issues[0].code).toBe('DATASET_HTTP_ERROR')

    const netErrFetch = vi.fn<typeof fetch>().mockRejectedValue(new Error('offline'))
    const netErrResult = await loadFilingsFromUrl('/data/filings.json', netErrFetch)
    expect(netErrResult.ok).toBe(false)
    expect(netErrResult.issues[0].code).toBe('DATASET_FETCH_FAILED')

    const badJsonFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response('<html>oops</html>', { status: 200 }),
    )
    const badJsonResult = await loadFilingsFromUrl('/data/filings.json', badJsonFetch)
    expect(badJsonResult.ok).toBe(false)
    expect(badJsonResult.issues[0].code).toBe('MALFORMED_JSON')
  })
})
