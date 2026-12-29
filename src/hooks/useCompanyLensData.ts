import { useCallback, useEffect, useState } from 'react'
import {
  buildCompanyIntelligence,
  generateCompanyStory,
  type CompanyIntelligence,
  type CompanyStory,
  type PipelineResult,
  type ProcessingIssue,
} from '../domain/index.ts'
import { DEFAULT_FILINGS_URL, loadFilingsFromUrl } from '../utils/loadFilings.ts'
import {
  buildSourceOccurrences,
  type RawOccurrenceEntry,
} from '../utils/sourceExplorer.ts'

export type CompanyLensLoadState =
  | { readonly status: 'loading' }
  | {
      readonly status: 'error'
      readonly issues: readonly ProcessingIssue[]
    }
  | {
      readonly status: 'empty'
      readonly company: string
      readonly pipeline: Extract<PipelineResult, { ok: true }>
      readonly intelligence: CompanyIntelligence
      readonly story: CompanyStory
      readonly rawOccurrences: readonly RawOccurrenceEntry[]
    }
  | {
      readonly status: 'ready'
      readonly pipeline: Extract<PipelineResult, { ok: true }>
      readonly intelligence: CompanyIntelligence
      readonly story: CompanyStory
      readonly rawOccurrences: readonly RawOccurrenceEntry[]
    }

export interface UseCompanyLensDataResult {
  readonly state: CompanyLensLoadState
  readonly reload: () => void
}

export function useCompanyLensData(
  url: string = DEFAULT_FILINGS_URL,
): UseCompanyLensDataResult {
  const [state, setState] = useState<CompanyLensLoadState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  const reload = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((prev) => prev + 1)
  }, [])

  useEffect(() => {
    let active = true

    async function run(): Promise<void> {
      const pipeline = await loadFilingsFromUrl(url)
      if (!active) return

      if (!pipeline.ok) {
        setState({ status: 'error', issues: pipeline.issues })
        return
      }

      const built = buildCompanyIntelligence(pipeline)
      if (!built.ok) {
        setState({ status: 'error', issues: built.issues })
        return
      }

      const story = generateCompanyStory(built.intelligence)
      const rawOccurrences = buildSourceOccurrences(pipeline, built.intelligence, story)

      if (pipeline.records.length === 0) {
        setState({
          status: 'empty',
          company: pipeline.company,
          pipeline,
          intelligence: built.intelligence,
          story,
          rawOccurrences,
        })
        return
      }

      setState({
        status: 'ready',
        pipeline,
        intelligence: built.intelligence,
        story,
        rawOccurrences,
      })
    }

    void run()

    return () => {
      active = false
    }
  }, [url, attempt])

  return { state, reload }
}
