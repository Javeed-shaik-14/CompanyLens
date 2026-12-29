import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  buildCompanyIntelligence,
  generateCompanyStory,
  parseAndProcessFilingsJson,
  processFilingsDataset,
} from '../src/domain/index.ts'

const DATASET_PATH = resolve(process.cwd(), 'filings.json')

describe('generateCompanyStory', () => {
  it('generates a deterministic, evidence-backed story for the supplied dataset', () => {
    const raw = readFileSync(DATASET_PATH, 'utf-8')
    const pipeline = parseAndProcessFilingsJson(raw)
    const built = buildCompanyIntelligence(pipeline)
    expect(built.ok).toBe(true)
    if (!built.ok) return

    const storyA = generateCompanyStory(built.intelligence)
    const storyB = generateCompanyStory(built.intelligence)
    expect(storyA).toEqual(storyB)

    expect(storyA.company).toBe('Tarangini Packaging Private Limited')
    expect(storyA.coverageLabel).toContain('8 of 9')
    expect(storyA.executiveSummary).toContain('FY 2024–25')
    expect(storyA.executiveSummary).toContain('FY 2020–21')

    const byId = (prefix: string) => storyA.insights.find((i) => i.id.startsWith(prefix))

    // Incorporation
    const inc = byId('STORY-INC-')
    expect(inc?.evidenceKind).toBe('reported_fact')
    expect(inc?.filingIds).toEqual(['S1001'])

    // Turnaround & loss swing
    expect(byId('STORY-TURN-PROFIT-S1042')?.summary).toContain('profit')
    expect(byId('STORY-TURN-LOSS-S1129')?.summary).toContain('loss')

    // Capital raise & directors
    expect(byId('STORY-ALLOT-S1077')?.summary).toContain('15,000')
    expect(byId('STORY-DIR-')?.filingIds).toEqual(['S1130', 'S1131'])

    // Missing FY 2020-21
    const missing = byId('STORY-MISSING-')
    expect(missing?.evidenceKind).toBe('rule_based_observation')
    expect(missing?.summary).toContain('FY 2020–21')
    expect(missing?.issueIds).toContain('DQ-MISSING-FY-2020-21')

    // Revised FY 2021-22
    const revised = byId('STORY-REVISED-S1171')
    expect(revised?.filingIds).toEqual(['S1166', 'S1171'])
    expect(revised?.summary).toContain('S1171')

    // Suspicious S1239 scale
    const scale = byId('STORY-SCALE-S1239')
    expect(scale?.evidenceKind).toBe('unresolved_uncertainty')
    expect(scale?.summary).toContain('₹8,91,000')
    expect(scale?.summary).toContain('₹77,000')
    expect(scale?.summary).toContain('-98.60%')
    expect(scale?.summary).toContain('+12,521.77%')

    // Duplicate consolidation
    expect(byId('STORY-DUP-S1081')?.filingIds).toEqual(['S1081'])

    // Unresolved loan chronology
    const loan = byId('STORY-LOAN-CONFLICT-S1190-S1102')
    expect(loan?.evidenceKind).toBe('unresolved_uncertainty')
    expect(loan?.summary).toContain('2019-06-30')
    expect(loan?.summary).toContain('2020-01-20')

    // Latest financial position flags distorted baseline
    const latest = byId('STORY-LATEST-S1266')
    expect(latest?.summary).toContain('9.10%')
    expect(latest?.summary).toContain('+12,521.77%')
    expect(latest?.summary).toContain('flagged prior-year baseline')
    expect(latest?.limitation).toContain('distorted')

    // Shareholders unverified current
    const shareholders = byId('STORY-SHAREHOLDERS-S1205')
    expect(shareholders?.limitation).toContain('not verified')

    // Ensure every evidence filing ID resolves to an existing unique filing
    expect(pipeline.ok).toBe(true)
    if (!pipeline.ok) return
    const validIds = new Set(pipeline.records.map((r) => r.id))
    for (const insight of storyA.insights) {
      for (const fid of insight.filingIds) {
        expect(validIds.has(fid)).toBe(true)
      }
    }
  })

  it('handles empty and partial datasets gracefully without fabricating claims', () => {
    const emptyPipeline = processFilingsDataset({ company: 'Blank Co', filings: [] })
    const emptyBuilt = buildCompanyIntelligence(emptyPipeline)
    expect(emptyBuilt.ok).toBe(true)
    if (!emptyBuilt.ok) return

    const emptyStory = generateCompanyStory(emptyBuilt.intelligence)
    expect(emptyStory.company).toBe('Blank Co')
    expect(emptyStory.insights).toHaveLength(0)
    expect(emptyStory.coverageLabel).toBe('No annual accounts available')

    const partialPipeline = processFilingsDataset({
      company: 'Solo Co',
      filings: [
        { id: 'P1', form: 'Incorporation', filed: '2023-05-01', financial_year: null, directors: ['Ana'], capital_inr: 50000 },
      ],
    })
    const partialBuilt = buildCompanyIntelligence(partialPipeline)
    expect(partialBuilt.ok).toBe(true)
    if (!partialBuilt.ok) return

    const partialStory = generateCompanyStory(partialBuilt.intelligence)
    expect(partialStory.insights).toHaveLength(1)
    expect(partialStory.insights[0].category).toBe('incorporation')
  })
})
