import {
  parseAndProcessFilingsJson,
  type PipelineResult,
} from '../domain/index.ts'

export const DEFAULT_FILINGS_URL = '/data/filings.json'

function createLoadFailure(code: string, message: string): PipelineResult {
  return {
    ok: false,
    records: [],
    invalidRecords: [],
    duplicates: [],
    issues: [
      {
        code,
        severity: 'fatal',
        scope: 'dataset',
        message,
      },
    ],
    stats: {
      rawCount: 0,
      validRecordCount: 0,
      invalidRecordCount: 0,
      uniqueCount: 0,
      equivalentDuplicatesRemoved: 0,
      idConflictGroups: 0,
      idConflictRecordCount: 0,
      categoryCounts: {
        Incorporation: 0,
        Accounts: 0,
        'Annual return': 0,
        'Share allotment': 0,
        'Loan registered': 0,
        'Loan repaid': 0,
        'Director joined': 0,
        'Director left': 0,
      },
    },
  }
}

/**
 * Browser-side loader kept separate from pure domain processing functions.
 * Fetches the local JSON endpoint and feeds the raw text into parseAndProcessFilingsJson.
 */
export async function loadFilingsFromUrl(
  url: string = DEFAULT_FILINGS_URL,
  fetchImpl: typeof fetch = fetch,
): Promise<PipelineResult> {
  let response: Response
  try {
    response = await fetchImpl(url, {
      headers: { Accept: 'application/json' },
    })
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Unknown network error.'
    return createLoadFailure(
      'DATASET_FETCH_FAILED',
      `Failed to fetch filings dataset from "${url}": ${detail}`,
    )
  }

  if (!response.ok) {
    return createLoadFailure(
      'DATASET_HTTP_ERROR',
      `Failed to load filings dataset from "${url}" (HTTP ${response.status} ${response.statusText}).`,
    )
  }

  let text: string
  try {
    text = await response.text()
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Unable to read response body.'
    return createLoadFailure(
      'DATASET_READ_FAILED',
      `Failed to read filings response from "${url}": ${detail}`,
    )
  }

  return parseAndProcessFilingsJson(text)
}
