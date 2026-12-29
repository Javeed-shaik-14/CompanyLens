import { useCallback, useMemo, useState } from 'react'
import { useCompanyLensData } from './hooks/useCompanyLensData.ts'
import { AppShell } from './components/common/AppShell.tsx'
import type { NavSection } from './components/common/navigationTypes.ts'
import { SourceInspectorDrawer } from './components/common/SourceInspectorDrawer.tsx'
import {
  EmptyStateView,
  ErrorStateView,
  LoadingStateView,
} from './components/common/StateView.tsx'
import { OverviewView } from './components/overview/OverviewView.tsx'
import { FinancialsView } from './components/financials/FinancialsView.tsx'
import { TimelineView } from './components/timeline/TimelineView.tsx'
import { DataQualityView } from './components/data-quality/DataQualityView.tsx'
import { SourceFilingsView } from './components/source-filings/SourceFilingsView.tsx'

export function App() {
  const { state, reload } = useCompanyLensData()
  const [activeSection, setActiveSection] = useState<NavSection>('overview')
  const [inspectorTarget, setInspectorTarget] = useState<{
    filingId: string | null
    sourceIndex: number | null
  }>({ filingId: null, sourceIndex: null })

  const handleInspectFiling = useCallback((filingId: string) => {
    setInspectorTarget({ filingId, sourceIndex: null })
  }, [])

  const handleInspectOccurrence = useCallback(
    (filingId: string, sourceIndex: number | null) => {
      setInspectorTarget({ filingId, sourceIndex })
    },
    [],
  )

  const handleCloseInspector = useCallback(() => {
    setInspectorTarget({ filingId: null, sourceIndex: null })
  }, [])

  const warningCount = useMemo(
    () =>
      state.status === 'ready'
        ? state.intelligence.dataQualityIssues.filter(
            (issue) =>
              issue.severity === 'warning' ||
              issue.severity === 'error' ||
              issue.severity === 'fatal',
          ).length
        : 0,
    [state],
  )

  if (state.status === 'loading') {
    return <LoadingStateView />
  }

  if (state.status === 'error') {
    return <ErrorStateView issues={state.issues} onRetry={reload} />
  }

  if (state.status === 'empty') {
    return <EmptyStateView company={state.company} onRetry={reload} />
  }

  const { intelligence, story, rawOccurrences } = state
  const series = intelligence.financialSeries
  const reportingRange =
    series.length > 0
      ? `${series[0].financialYear} to ${series[series.length - 1].financialYear}`
      : 'No annual accounts'

  return (
    <>
      <AppShell
        company={intelligence.company}
        reportingRange={reportingRange}
        rawCount={intelligence.processingStats.rawCount}
        uniqueCount={intelligence.processingStats.uniqueCount}
        warningCount={warningCount}
        activeSection={activeSection}
        onNavigate={setActiveSection}
      >
        {activeSection === 'overview' ? (
          <OverviewView
            intelligence={intelligence}
            story={story}
            onNavigate={setActiveSection}
            onInspectFiling={handleInspectFiling}
          />
        ) : null}

        {activeSection === 'financials' ? (
          <FinancialsView
            intelligence={intelligence}
            onInspectFiling={handleInspectFiling}
          />
        ) : null}

        {activeSection === 'timeline' ? (
          <TimelineView
            intelligence={intelligence}
            onInspectFiling={handleInspectFiling}
          />
        ) : null}

        {activeSection === 'data-quality' ? (
          <DataQualityView
            intelligence={intelligence}
            onInspectFiling={handleInspectFiling}
          />
        ) : null}

        {activeSection === 'sources' ? (
          <SourceFilingsView
            occurrences={rawOccurrences}
            rawCount={intelligence.processingStats.rawCount}
            uniqueCount={intelligence.processingStats.uniqueCount}
            onInspectOccurrence={handleInspectOccurrence}
          />
        ) : null}
      </AppShell>

      <SourceInspectorDrawer
        occurrences={rawOccurrences}
        activeFilingId={inspectorTarget.filingId}
        activeSourceIndex={inspectorTarget.sourceIndex}
        issues={intelligence.dataQualityIssues}
        insights={story.insights}
        onClose={handleCloseInspector}
        onSelectOccurrence={handleInspectOccurrence}
      />
    </>
  )
}

export default App
