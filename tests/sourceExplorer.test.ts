import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  buildCompanyIntelligence,
  generateCompanyStory,
  parseAndProcessFilingsJson,
} from '../src/domain/index.ts'
import {
  buildSourceOccurrences,
  filterSourceOccurrences,
} from '../src/utils/sourceExplorer.ts'

const DATASET_PATH = resolve(process.cwd(), 'filings.json')

describe('buildSourceOccurrences', () => {
  it('exposes all 19 original raw occurrences including duplicate S1081 records and links issues/insights', () => {
    const raw = readFileSync(DATASET_PATH, 'utf-8')
    const pipeline = parseAndProcessFilingsJson(raw)
    expect(pipeline.ok).toBe(true)
    if (!pipeline.ok) return

    const built = buildCompanyIntelligence(pipeline)
    expect(built.ok).toBe(true)
    if (!built.ok) return

    const story = generateCompanyStory(built.intelligence)
    const occurrences = buildSourceOccurrences(pipeline, built.intelligence, story)

    expect(occurrences).toHaveLength(19)
    expect(occurrences.map((o) => o.sourceIndex)).toEqual(
      Array.from({ length: 19 }, (_, i) => i),
    )

    const s1081Occurrences = occurrences.filter((o) => o.filingId === 'S1081')
    expect(s1081Occurrences).toHaveLength(2)
    expect(s1081Occurrences.map((o) => o.originalDate)).toEqual(['29/10/2019', '2019-10-29'])
    expect(s1081Occurrences.map((o) => o.status)).toEqual(['canonical', 'duplicate_consolidated'])

    const s1166 = occurrences.find((o) => o.filingId === 'S1166')
    expect(s1166?.status).toBe('superseded')

    const s1239 = occurrences.find((o) => o.filingId === 'S1239')
    expect(s1239?.relatedIssueIds).toContain('DQ-SCALE-S1239')
    expect(s1239?.relatedInsightIds).toContain('STORY-SCALE-S1239')
  })

  it('filters source occurrences across mode, search query, category, and status', () => {
    const raw = readFileSync(DATASET_PATH, 'utf-8')
    const pipeline = parseAndProcessFilingsJson(raw)
    const built = buildCompanyIntelligence(pipeline)
    expect(built.ok).toBe(true)
    if (!built.ok) return
    const story = generateCompanyStory(built.intelligence)
    const occurrences = buildSourceOccurrences(pipeline, built.intelligence, story)

    // Canonical view hides the duplicate consolidated occurrence
    const canonical = filterSourceOccurrences(occurrences, {
      viewMode: 'canonical',
      searchQuery: '',
      categoryFilter: 'all',
      statusFilter: 'all',
    })
    expect(canonical).toHaveLength(18)

    // Search matches lender inside raw JSON
    const bankMatches = filterSourceOccurrences(occurrences, {
      viewMode: 'raw',
      searchQuery: 'sample bank',
      categoryFilter: 'all',
      statusFilter: 'all',
    })
    expect(bankMatches.map((m) => m.filingId).sort()).toEqual(['S1102', 'S1190'])

    // Category + status filter combo
    const supersededAccounts = filterSourceOccurrences(occurrences, {
      viewMode: 'raw',
      searchQuery: '',
      categoryFilter: 'Accounts',
      statusFilter: 'superseded',
    })
    expect(supersededAccounts.map((m) => m.filingId)).toEqual(['S1166'])

    // Unmatched search returns empty array cleanly
    expect(
      filterSourceOccurrences(occurrences, {
        viewMode: 'raw',
        searchQuery: 'nonexistent-xyz',
        categoryFilter: 'all',
        statusFilter: 'all',
      }),
    ).toHaveLength(0)
  })
})
