import type {
  CorporateEvent,
  CorporateEventSummary,
  DirectorChangeObservation,
  ShareAllotmentObservation,
  ShareholderObservation,
} from './intelligenceTypes.ts'
import type {
  NormalizedAnnualReturnFiling,
  NormalizedFiling,
  NormalizedIncorporationFiling,
} from './types.ts'

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`
}

function buildCorporateEvent(filing: NormalizedFiling): CorporateEvent {
  switch (filing.form) {
    case 'Incorporation':
      return {
        id: `EVT-${filing.id}`,
        type: 'incorporation',
        date: filing.filed.iso,
        financialYear: null,
        title: 'Company incorporated',
        description: `Incorporated with initial capital of ${formatInr(filing.capital.inrValue)} and initial directors: ${filing.directors.join(', ')}.`,
        sourceFilingId: filing.id,
        sourceRefs: filing.sourceRefs,
        metadata: {
          directors: filing.directors,
          capitalInr: filing.capital.inrValue,
        },
      }
    case 'Share allotment':
      return {
        id: `EVT-${filing.id}`,
        type: 'share_allotment',
        date: filing.filed.iso,
        financialYear: null,
        title: 'Share allotment filed',
        description: `Allotted ${filing.shares.toLocaleString('en-IN')} shares raising ${formatInr(filing.raised.inrValue)}.`,
        sourceFilingId: filing.id,
        sourceRefs: filing.sourceRefs,
        metadata: {
          shares: filing.shares,
          raisedInr: filing.raised.inrValue,
        },
      }
    case 'Director joined':
      return {
        id: `EVT-${filing.id}`,
        type: 'director_joined',
        date: filing.filed.iso,
        financialYear: null,
        title: `Director joined: ${filing.name}`,
        description: `${filing.name} joined as a director.`,
        sourceFilingId: filing.id,
        sourceRefs: filing.sourceRefs,
        metadata: {
          name: filing.name,
        },
      }
    case 'Director left':
      return {
        id: `EVT-${filing.id}`,
        type: 'director_left',
        date: filing.filed.iso,
        financialYear: null,
        title: `Director departed: ${filing.name}`,
        description: `${filing.name} ceased to be a director.`,
        sourceFilingId: filing.id,
        sourceRefs: filing.sourceRefs,
        metadata: {
          name: filing.name,
        },
      }
    case 'Annual return':
      return {
        id: `EVT-${filing.id}`,
        type: 'annual_return',
        date: filing.filed.iso,
        financialYear: filing.financialYear.canonical,
        title: `Annual return filed (${filing.financialYear.canonical})`,
        description: `Reported ${filing.shareholders.toLocaleString('en-IN')} shareholders for ${filing.financialYear.canonical}.`,
        sourceFilingId: filing.id,
        sourceRefs: filing.sourceRefs,
        metadata: {
          shareholders: filing.shareholders,
        },
      }
    case 'Accounts':
      return {
        id: `EVT-${filing.id}`,
        type: 'accounts_filed',
        date: filing.filed.iso,
        financialYear: filing.financialYear.canonical,
        title: filing.note
          ? `Accounts filed (${filing.financialYear.canonical} — ${filing.note})`
          : `Accounts filed (${filing.financialYear.canonical})`,
        description: `Reported revenue ${formatInr(filing.revenue.inrValue)} and profit ${formatInr(filing.profit.inrValue)} (original unit: ${filing.revenue.originalUnit}).`,
        sourceFilingId: filing.id,
        sourceRefs: filing.sourceRefs,
        metadata: {
          revenueInr: filing.revenue.inrValue,
          profitInr: filing.profit.inrValue,
          originalUnit: filing.revenue.originalUnit,
          note: filing.note ?? null,
        },
      }
    case 'Loan registered':
      return {
        id: `EVT-${filing.id}`,
        type: 'loan_registered',
        date: filing.filed.iso,
        financialYear: null,
        title: `Loan registered (${filing.lender})`,
        description: `Loan of ${formatInr(filing.amount.inrValue)} registered with ${filing.lender}.`,
        sourceFilingId: filing.id,
        sourceRefs: filing.sourceRefs,
        metadata: {
          lender: filing.lender,
          amountInr: filing.amount.inrValue,
        },
      }
    case 'Loan repaid':
      return {
        id: `EVT-${filing.id}`,
        type: 'loan_repaid',
        date: filing.filed.iso,
        financialYear: null,
        title: `Loan repayment filed (${filing.lender})`,
        description: `Repayment of ${formatInr(filing.amount.inrValue)} recorded for ${filing.lender}.`,
        sourceFilingId: filing.id,
        sourceRefs: filing.sourceRefs,
        metadata: {
          lender: filing.lender,
          amountInr: filing.amount.inrValue,
        },
      }
  }
}

/**
 * Extracts chronological corporate events and evidence-backed governance observations
 * strictly from normalized filings without inferring unverified current status or ownership %.
 */
export function buildCorporateEventSummary(
  records: readonly NormalizedFiling[],
): CorporateEventSummary {
  const orderedRecords = [...records].sort((a, b) => {
    if (a.filed.iso < b.filed.iso) return -1
    if (a.filed.iso > b.filed.iso) return 1
    if (a.id < b.id) return -1
    if (a.id > b.id) return 1
    return a.sourceRef.index - b.sourceRef.index
  })

  const events = orderedRecords.map(buildCorporateEvent)

  const incorporation = orderedRecords.find(
    (r): r is NormalizedIncorporationFiling => r.form === 'Incorporation',
  )

  const directorEvents: DirectorChangeObservation[] = []
  const observedShareAllotments: ShareAllotmentObservation[] = []
  let totalObservedAllotmentShares = 0
  let totalObservedAllotmentRaisedInr = 0

  const annualReturns: NormalizedAnnualReturnFiling[] = []

  for (const record of orderedRecords) {
    if (record.form === 'Director joined') {
      directorEvents.push({
        date: record.filed.iso,
        action: 'joined',
        name: record.name,
        filingId: record.id,
      })
    } else if (record.form === 'Director left') {
      directorEvents.push({
        date: record.filed.iso,
        action: 'left',
        name: record.name,
        filingId: record.id,
      })
    } else if (record.form === 'Share allotment') {
      observedShareAllotments.push({
        date: record.filed.iso,
        shares: record.shares,
        raisedInr: record.raised.inrValue,
        filingId: record.id,
      })
      totalObservedAllotmentShares += record.shares
      totalObservedAllotmentRaisedInr += record.raised.inrValue
    } else if (record.form === 'Annual return') {
      annualReturns.push(record)
    }
  }

  let latestObservedShareholders: ShareholderObservation | null = null
  if (annualReturns.length > 0) {
    const sortedReturns = [...annualReturns].sort((a, b) => {
      const yearCmp = b.financialYear.startYear - a.financialYear.startYear
      if (yearCmp !== 0) return yearCmp
      if (b.filed.iso < a.filed.iso) return -1
      if (b.filed.iso > a.filed.iso) return 1
      return b.sourceRef.index - a.sourceRef.index
    })
    const latestReturn = sortedReturns[0]
    latestObservedShareholders = {
      count: latestReturn.shareholders,
      financialYear: latestReturn.financialYear.canonical,
      filingId: latestReturn.id,
      date: latestReturn.filed.iso,
      verifiedCurrent: false,
    }
  }

  const interpretationNotes = [
    'Shareholder counts represent the latest observed Annual return filing and are not verified current shareholder totals.',
    'Ownership percentages, current paid-up capital, and complete current director rosters cannot be verified from this dataset alone.',
  ]

  return {
    incorporationDate: incorporation?.filed.iso ?? null,
    initialDirectors: incorporation ? [...incorporation.directors] : [],
    initialCapitalInr: incorporation?.capital.inrValue ?? null,
    directorEvents,
    observedShareAllotments,
    totalObservedAllotmentShares,
    totalObservedAllotmentRaisedInr,
    latestObservedShareholders,
    events,
    interpretationNotes,
  }
}
