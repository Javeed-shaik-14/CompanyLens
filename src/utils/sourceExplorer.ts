import type {
  CompanyIntelligence,
  CompanyStory,
  NormalizedFiling,
  PipelineResult,
  SourceRef,
} from '../domain/index.ts'

export interface RawOccurrenceEntry {
  readonly sourceIndex: number
  readonly filingId: string
  readonly form: string
  readonly originalDate: string
  readonly normalizedDate: string | null
  readonly financialYear: string | null
  readonly status: 'canonical' | 'duplicate_consolidated' | 'superseded' | 'id_conflict' | 'invalid'
  readonly isDuplicateOccurrence: boolean
  readonly isKeptOccurrence: boolean
  readonly raw: Readonly<Record<string, unknown>>
  readonly normalized: NormalizedFiling | null
  readonly relatedIssueIds: readonly string[]
  readonly relatedInsightIds: readonly string[]
}

function getStringField(raw: Readonly<Record<string, unknown>>, key: string): string | null {
  const val = raw[key]
  return typeof val === 'string' && val.trim().length > 0 ? val : null
}

function determineStatus(
  filing: NormalizedFiling,
  ref: SourceRef,
  supersededIds: ReadonlySet<string>,
): { status: RawOccurrenceEntry['status']; isDuplicate: boolean; isKept: boolean } {
  const isDuplicate = filing.sourceRefs.length > 1
  const isKept = filing.sourceRef.index === ref.index

  if (filing.hasIdConflict) {
    return { status: 'id_conflict', isDuplicate: true, isKept }
  }
  if (isDuplicate && !isKept) {
    return { status: 'duplicate_consolidated', isDuplicate: true, isKept: false }
  }
  if (supersededIds.has(filing.id)) {
    return { status: 'superseded', isDuplicate, isKept }
  }
  return { status: 'canonical', isDuplicate, isKept }
}

/**
 * Expands every unique normalized record (and any invalid record) back to all original
 * raw source occurrences so users can inspect every single record from filings.json.
 */
export function buildSourceOccurrences(
  pipeline: PipelineResult,
  intelligence: CompanyIntelligence | null,
  story: CompanyStory | null,
): RawOccurrenceEntry[] {
  const supersededIds = new Set<string>(
    intelligence?.reconciliation.supersededAccounts.map((a) => a.id) ?? [],
  )

  const issuesByFilingId = new Map<string, string[]>()
  for (const issue of intelligence?.dataQualityIssues ?? []) {
    for (const fid of issue.sourceFilingIds) {
      const list = issuesByFilingId.get(fid)
      if (list) list.push(issue.id)
      else issuesByFilingId.set(fid, [issue.id])
    }
  }

  const insightsByFilingId = new Map<string, string[]>()
  for (const insight of story?.insights ?? []) {
    for (const fid of insight.filingIds) {
      const list = insightsByFilingId.get(fid)
      if (list) list.push(insight.id)
      else insightsByFilingId.set(fid, [insight.id])
    }
  }

  const seenIndices = new Set<number>()
  const entries: RawOccurrenceEntry[] = []

  for (const filing of pipeline.records) {
    for (const ref of filing.sourceRefs) {
      if (seenIndices.has(ref.index)) continue
      seenIndices.add(ref.index)

      const { status, isDuplicate, isKept } = determineStatus(filing, ref, supersededIds)
      entries.push({
        sourceIndex: ref.index,
        filingId: filing.id,
        form: filing.form,
        originalDate: getStringField(ref.raw, 'filed') ?? filing.filed.original,
        normalizedDate: filing.filed.iso,
        financialYear: filing.financialYear?.canonical ?? null,
        status,
        isDuplicateOccurrence: isDuplicate,
        isKeptOccurrence: isKept,
        raw: ref.raw,
        normalized: filing,
        relatedIssueIds: issuesByFilingId.get(filing.id) ?? [],
        relatedInsightIds: insightsByFilingId.get(filing.id) ?? [],
      })
    }
  }

  for (const invalidRef of pipeline.invalidRecords) {
    if (seenIndices.has(invalidRef.index)) continue
    seenIndices.add(invalidRef.index)

    const filingId = invalidRef.id ?? getStringField(invalidRef.raw, 'id') ?? `IDX-${invalidRef.index}`
    entries.push({
      sourceIndex: invalidRef.index,
      filingId,
      form: getStringField(invalidRef.raw, 'form') ?? 'Unknown',
      originalDate: getStringField(invalidRef.raw, 'filed') ?? 'Unavailable',
      normalizedDate: null,
      financialYear: getStringField(invalidRef.raw, 'financial_year'),
      status: 'invalid',
      isDuplicateOccurrence: false,
      isKeptOccurrence: false,
      raw: invalidRef.raw,
      normalized: null,
      relatedIssueIds: issuesByFilingId.get(filingId) ?? [],
      relatedInsightIds: [],
    })
  }

  return entries.sort((a, b) => a.sourceIndex - b.sourceIndex)
}

export interface SourceFilterOptions {
  readonly viewMode: 'raw' | 'canonical'
  readonly searchQuery: string
  readonly categoryFilter: string
  readonly statusFilter: 'all' | RawOccurrenceEntry['status']
}

/**
 * Pure filtering helper for the Source Filings explorer so search and filter behavior
 * is directly unit-testable outside React rendering.
 */
export function filterSourceOccurrences(
  occurrences: readonly RawOccurrenceEntry[],
  options: SourceFilterOptions,
): RawOccurrenceEntry[] {
  const baseEntries =
    options.viewMode === 'raw'
      ? occurrences
      : occurrences.filter((o) => o.status !== 'duplicate_consolidated')

  const query = options.searchQuery.trim().toLowerCase()
  return baseEntries.filter((entry) => {
    if (options.categoryFilter !== 'all' && entry.form !== options.categoryFilter) {
      return false
    }
    if (options.statusFilter !== 'all' && entry.status !== options.statusFilter) {
      return false
    }
    if (query.length === 0) return true
    const haystack = [
      entry.filingId,
      entry.form,
      entry.originalDate,
      entry.normalizedDate ?? '',
      entry.financialYear ?? '',
      JSON.stringify(entry.raw),
    ]
      .join(' ')
      .toLowerCase()
    return haystack.includes(query)
  })
}
