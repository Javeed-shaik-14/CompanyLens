export type NavSection =
  | 'overview'
  | 'financials'
  | 'timeline'
  | 'data-quality'
  | 'sources'

export interface NavItem {
  readonly id: NavSection
  readonly label: string
  readonly description: string
}

export const NAV_ITEMS: readonly NavItem[] = [
  { id: 'overview', label: 'Overview', description: 'Executive summary & story' },
  { id: 'financials', label: 'Financial Performance', description: 'Charts, accounts & revisions' },
  { id: 'timeline', label: 'Company Timeline', description: 'Events, governance & loans' },
  { id: 'data-quality', label: 'Data Quality', description: 'Warnings & audit checks' },
  { id: 'sources', label: 'Source Filings', description: 'Raw records & provenance' },
]
