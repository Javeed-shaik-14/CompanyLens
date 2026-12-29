import type {
  CompanyIntelligence,
  DataQualityIssue,
  FinancialYearPoint,
} from './intelligenceTypes.ts'
import type { CompanyStory, StoryInsight, StoryMetric } from './storyTypes.ts'

function formatInrExact(amount: number): string {
  const abs = Math.abs(amount)
  const formatted = abs.toLocaleString('en-IN', { maximumFractionDigits: 2 })
  return `${amount < 0 ? '-' : ''}₹${formatted}`
}

function formatInrReadable(amount: number): string {
  const abs = Math.abs(amount)
  const sign = amount < 0 ? '-' : ''
  if (abs >= 10_000_000) {
    return `${sign}₹${(abs / 10_000_000).toFixed(2)} Cr`
  }
  if (abs >= 100_000) {
    return `${sign}₹${(abs / 100_000).toFixed(2)} L`
  }
  return formatInrExact(amount)
}

function formatPct(value: number): string {
  const formatted = Math.abs(value).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `${value < 0 ? '-' : '+'}${formatted}%`
}

function findIssuesByCategory(
  issues: readonly DataQualityIssue[],
  category: DataQualityIssue['category'],
): DataQualityIssue[] {
  return issues.filter((issue) => issue.category === category)
}

function metric(label: string, value: string, rawNumericValue?: number | null): StoryMetric {
  return rawNumericValue !== undefined ? { label, value, rawNumericValue } : { label, value }
}

/**
 * Generates a deterministic, evidence-backed corporate story purely from CompanyIntelligence.
 * Never fabricates causes, never hides missing/suspicious data, and never hardcodes dataset names or IDs.
 */
export function generateCompanyStory(intelligence: CompanyIntelligence): CompanyStory {
  const {
    company,
    summary,
    financialSeries,
    reconciliation,
    loans,
    corporateEvents,
    dataQualityIssues,
  } = intelligence

  const insights: StoryInsight[] = []
  let order = 1

  const push = (item: Omit<StoryInsight, 'order'>): void => {
    insights.push({ ...item, order })
    order += 1
  }

  // 1. Incorporation & initial capital
  const incEvent = corporateEvents.events.find((e) => e.type === 'incorporation')
  if (corporateEvents.incorporationDate !== null && incEvent !== undefined) {
    const metrics: StoryMetric[] = [
      metric('Incorporated', corporateEvents.incorporationDate),
    ]
    if (corporateEvents.initialCapitalInr !== null) {
      metrics.push(
        metric(
          'Initial capital',
          formatInrExact(corporateEvents.initialCapitalInr),
          corporateEvents.initialCapitalInr,
        ),
      )
    }
    const directorsText =
      corporateEvents.initialDirectors.length > 0
        ? ` with initial directors ${corporateEvents.initialDirectors.join(' and ')}`
        : ''
    const capitalText =
      corporateEvents.initialCapitalInr !== null
        ? ` and initial reported capital of ${formatInrExact(corporateEvents.initialCapitalInr)}`
        : ''

    push({
      id: `STORY-INC-${incEvent.sourceFilingId}`,
      title: 'Company incorporation and founding structure',
      summary: `${company} was incorporated on ${corporateEvents.incorporationDate}${directorsText}${capitalText}, according to filing ${incEvent.sourceFilingId}.`,
      category: 'incorporation',
      severity: 'info',
      evidenceKind: 'reported_fact',
      periods: [corporateEvents.incorporationDate],
      filingIds: [incEvent.sourceFilingId],
      issueIds: [],
      metrics,
      limitation: 'Incorporation records establish founding details only, not current paid-up capital or current shareholding.',
    })
  }

  // 2. Earliest reported financial year (early business performance)
  const reportedPoints = financialSeries.filter(
    (p): p is FinancialYearPoint & { revenueInr: number; profitInr: number; selectedFilingId: string } =>
      p.revenueInr !== null && p.profitInr !== null && p.selectedFilingId !== null,
  )

  if (reportedPoints.length > 0) {
    const first = reportedPoints[0]
    const resultWord =
      first.profitInr < 0
        ? `a net loss of ${formatInrExact(Math.abs(first.profitInr))}`
        : first.profitInr > 0
          ? `a net profit of ${formatInrExact(first.profitInr)}`
          : 'breakeven profit (₹0)'

    const marginStr = first.profitMarginPct !== null ? `${first.profitMarginPct.toFixed(2)}%` : 'Unavailable'
    push({
      id: `STORY-EARLY-${first.selectedFilingId}`,
      title: `First reported financial year (${first.financialYear})`,
      summary: `In ${first.financialYear} (filing ${first.selectedFilingId}), ${company} reported revenue of ${formatInrReadable(first.revenueInr)} (${formatInrExact(first.revenueInr)}) and ${resultWord}.`,
      category: 'financial_performance',
      severity: 'info',
      evidenceKind: 'reported_fact',
      periods: [first.financialYear],
      filingIds: [first.selectedFilingId],
      issueIds: first.issueIds,
      metrics: [
        metric('Revenue', formatInrReadable(first.revenueInr), first.revenueInr),
        metric('Profit / Loss', formatInrReadable(first.profitInr), first.profitInr),
        metric('Margin', marginStr, first.profitMarginPct),
      ],
      limitation: 'The supplied filings do not explain underlying operating drivers behind early-year margins or costs.',
    })
  }

  // 3. Profitability transitions (loss-to-profit and profit-to-loss)
  for (const point of financialSeries) {
    if (
      point.selectedFilingId === null ||
      point.revenueInr === null ||
      point.profitInr === null
    ) {
      continue
    }

    if (point.profitLossTransition === 'loss_to_profit') {
      const growthText =
        point.yoyRevenueGrowthPct !== null
          ? ` Revenue moved ${formatPct(point.yoyRevenueGrowthPct)} year-over-year to ${formatInrReadable(point.revenueInr)}.`
          : ''
      const earlyJumpIssues = point.issueIds.filter((id) => id.startsWith('DQ-REV-JUMP-'))
      push({
        id: `STORY-TURN-PROFIT-${point.selectedFilingId}`,
        title: `Turned profitable in ${point.financialYear}`,
        summary: `Following a loss in the preceding financial year, ${company} reported a profit of ${formatInrReadable(point.profitInr)} (${formatInrExact(point.profitInr)}) in ${point.financialYear}.${growthText} Because the prior-year profit baseline was negative, a YoY profit growth percentage is intentionally omitted.`,
        category: 'profitability_shift',
        severity: earlyJumpIssues.length > 0 ? 'warning' : 'info',
        evidenceKind: 'calculated_metric',
        periods: [point.financialYear],
        filingIds: [point.selectedFilingId],
        issueIds: point.issueIds,
        metrics: [
          metric('Revenue', formatInrReadable(point.revenueInr), point.revenueInr),
          metric('Profit', formatInrReadable(point.profitInr), point.profitInr),
          metric(
            'YoY revenue',
            point.yoyRevenueGrowthPct !== null ? formatPct(point.yoyRevenueGrowthPct) : 'Unavailable',
            point.yoyRevenueGrowthPct,
          ),
        ],
        limitation:
          earlyJumpIssues.length > 0
            ? 'Large percentage revenue growth from a small early-stage base triggers a heuristic jump warning and may represent legitimate initial expansion rather than an error.'
            : 'Source filings do not state operational causes for the transition to profitability.',
      })
    } else if (point.profitLossTransition === 'profit_to_loss') {
      const revChangeText =
        point.yoyRevenueGrowthPct !== null
          ? ` Revenue changed ${formatPct(point.yoyRevenueGrowthPct)} YoY to ${formatInrReadable(point.revenueInr)}.`
          : ''
      push({
        id: `STORY-TURN-LOSS-${point.selectedFilingId}`,
        title: `Swung to a loss in ${point.financialYear}`,
        summary: `After a profitable preceding year, ${company} reported a net loss of ${formatInrReadable(Math.abs(point.profitInr))} (${formatInrExact(point.profitInr)}) in ${point.financialYear}.${revChangeText}`,
        category: 'profitability_shift',
        severity: 'warning',
        evidenceKind: 'calculated_metric',
        periods: [point.financialYear],
        filingIds: [point.selectedFilingId],
        issueIds: point.issueIds,
        metrics: [
          metric('Revenue', formatInrReadable(point.revenueInr), point.revenueInr),
          metric('Net loss', formatInrReadable(point.profitInr), point.profitInr),
          metric(
            'Margin',
            point.profitMarginPct !== null ? `${point.profitMarginPct.toFixed(2)}%` : 'Unavailable',
            point.profitMarginPct,
          ),
        ],
        limitation: 'Raw filings do not provide expense breakdowns or management commentary explaining why the company incurred a loss.',
      })
    }
  }

  // 4. Share allotments & capital raised
  for (const allotment of corporateEvents.observedShareAllotments) {
    push({
      id: `STORY-ALLOT-${allotment.filingId}`,
      title: 'Share allotment and equity capital raised',
      summary: `On ${allotment.date}, ${company} filed a share allotment (filing ${allotment.filingId}) issuing ${allotment.shares.toLocaleString('en-IN')} shares and raising ${formatInrExact(allotment.raisedInr)} (${formatInrReadable(allotment.raisedInr)}).`,
      category: 'capital_raise',
      severity: 'info',
      evidenceKind: 'reported_fact',
      periods: [allotment.date],
      filingIds: [allotment.filingId],
      issueIds: [],
      metrics: [
        metric('Shares allotted', allotment.shares.toLocaleString('en-IN'), allotment.shares),
        metric('Capital raised', formatInrReadable(allotment.raisedInr), allotment.raisedInr),
      ],
      limitation: 'Allotment filings do not disclose subscriber identities, share class, or resulting ownership percentages.',
    })
  }

  // 5. Director changes
  if (corporateEvents.directorEvents.length > 0) {
    const filingIds = corporateEvents.directorEvents.map((e) => e.filingId)
    const dates = Array.from(new Set(corporateEvents.directorEvents.map((e) => e.date)))
    const clauses = corporateEvents.directorEvents.map((e) =>
      e.action === 'left'
        ? `${e.name} left (${e.date}, ${e.filingId})`
        : `${e.name} joined (${e.date}, ${e.filingId})`,
    )
    push({
      id: `STORY-DIR-${filingIds.join('-')}`,
      title: 'Recorded board / director changes',
      summary: `Director filings record the following governance changes: ${clauses.join('; ')}.`,
      category: 'governance',
      severity: 'info',
      evidenceKind: 'reported_fact',
      periods: dates,
      filingIds,
      issueIds: [],
      metrics: [
        metric('Events recorded', String(corporateEvents.directorEvents.length), corporateEvents.directorEvents.length),
      ],
      limitation: 'The dataset does not include reasons for director changes or confirm whether subsequent unrecorded appointments/resignations occurred.',
    })
  }

  // 6. Missing financial periods
  const missingIssues = findIssuesByCategory(dataQualityIssues, 'missing_period')
  if (summary.missingYears.length > 0) {
    push({
      id: `STORY-MISSING-${summary.missingYears.map((y) => y.replace(/[^A-Za-z0-9]/g, '')).join('-')}`,
      title: `Missing annual accounts (${summary.missingYears.join(', ')})`,
      summary: `Within the ${summary.totalYearsInSeries}-year range (${financialSeries[0]?.financialYear ?? ''} to ${financialSeries[financialSeries.length - 1]?.financialYear ?? ''}), annual accounts are absent for ${summary.missingYears.join(', ')}. Figures for missing years remain unavailable (null) and YoY growth is not computed across the gap.`,
      category: 'missing_data',
      severity: 'warning',
      evidenceKind: 'rule_based_observation',
      periods: summary.missingYears,
      filingIds: [],
      issueIds: missingIssues.map((i) => i.id),
      metrics: [
        metric(
          'Coverage',
          `${summary.availableYearsCount}/${summary.totalYearsInSeries} (${summary.coveragePct !== null ? summary.coveragePct.toFixed(2) : '0.00'}%)`,
          summary.coveragePct,
        ),
        metric('Missing years', String(summary.missingYearsCount), summary.missingYearsCount),
      ],
      limitation: 'Absence from this dataset does not establish whether the company failed to file or whether the export is incomplete.',
    })
  }

  // 7. Revised annual accounts
  const revisedReconciled = reconciliation.reconciled.filter(
    (r) => r.status === 'revised' && r.selected !== null && r.revisionDiff !== null,
  )
  for (const item of revisedReconciled) {
    if (item.selected === null || item.revisionDiff === null) continue
    const diff = item.revisionDiff
    const revDelta = `${diff.revenueDeltaInr >= 0 ? '+' : ''}${formatInrExact(diff.revenueDeltaInr)}`
    const profDelta = `${diff.profitDeltaInr >= 0 ? '+' : ''}${formatInrExact(diff.profitDeltaInr)}`
    const relatedIssue = dataQualityIssues.find(
      (q) => q.category === 'revised_accounts' && q.affectedPeriod === item.financialYear.canonical,
    )
    push({
      id: `STORY-REVISED-${item.selected.id}`,
      title: `Revised annual accounts selected (${item.financialYear.canonical})`,
      summary: `Two distinct accounts filings exist for ${item.financialYear.canonical}. Explicitly revised filing ${item.selected.id} (revenue ${formatInrReadable(item.selected.revenue.inrValue)}, profit ${formatInrReadable(item.selected.profit.inrValue)}) was selected over ${diff.baselineFilingId}, changing revenue by ${revDelta} and profit by ${profDelta}. Both original and revised records are preserved for auditability.`,
      category: 'reconciliation',
      severity: 'info',
      evidenceKind: 'rule_based_observation',
      periods: [item.financialYear.canonical],
      filingIds: item.sourceFilingIds,
      issueIds: relatedIssue ? [relatedIssue.id] : [],
      metrics: [
        metric('Selected revenue', formatInrReadable(item.selected.revenue.inrValue), item.selected.revenue.inrValue),
        metric('Revenue revision', revDelta, diff.revenueDeltaInr),
        metric('Profit revision', profDelta, diff.profitDeltaInr),
      ],
      limitation: 'Filings do not disclose the reason for restating the original accounts.',
    })
  }

  // 8. Suspicious reporting scale (unit inconsistency warnings)
  const scaleIssues = findIssuesByCategory(dataQualityIssues, 'scale_inconsistency')
  for (const issue of scaleIssues) {
    const flaggedYear = typeof issue.supportingValues.flaggedYear === 'string'
      ? issue.supportingValues.flaggedYear
      : issue.affectedPeriod
    const flaggedId = typeof issue.supportingValues.flaggedFilingId === 'string'
      ? issue.supportingValues.flaggedFilingId
      : issue.sourceFilingIds[1] ?? issue.sourceFilingIds[0] ?? ''
    const rev = typeof issue.supportingValues.flaggedRevenueInr === 'number'
      ? issue.supportingValues.flaggedRevenueInr
      : null
    const prof = typeof issue.supportingValues.flaggedProfitInr === 'number'
      ? issue.supportingValues.flaggedProfitInr
      : null
    const dropPct = typeof issue.supportingValues.prevToCurrChangePct === 'number'
      ? issue.supportingValues.prevToCurrChangePct
      : null
    const reboundPct = typeof issue.supportingValues.currToNextChangePct === 'number'
      ? issue.supportingValues.currToNextChangePct
      : null

    push({
      id: `STORY-SCALE-${flaggedId || 'UNKNOWN'}`,
      title: `Possible unit/scale inconsistency in ${flaggedYear ?? 'flagged period'}`,
      summary: `Filing ${flaggedId} reports revenue of ${rev !== null ? formatInrExact(rev) : 'Unavailable'} and profit of ${prof !== null ? formatInrExact(prof) : 'Unavailable'}${dropPct !== null && reboundPct !== null ? ` (${formatPct(dropPct)} YoY drop followed by ${formatPct(reboundPct)} YoY rebound in the next year)` : ''}. This pattern is consistent with a potential unit mismatch (such as crores entered as lakhs), but reported values are preserved unchanged rather than silently corrected.`,
      category: 'data_quality',
      severity: 'warning',
      evidenceKind: 'unresolved_uncertainty',
      periods: flaggedYear ? [flaggedYear] : [],
      filingIds: issue.sourceFilingIds,
      issueIds: [issue.id],
      metrics: [
        metric('Reported revenue', rev !== null ? formatInrExact(rev) : 'Unavailable', rev),
        metric('Reported profit', prof !== null ? formatInrExact(prof) : 'Unavailable', prof),
        metric('YoY change into period', dropPct !== null ? formatPct(dropPct) : 'Unavailable', dropPct),
      ],
      limitation: 'Heuristic threshold indicator only — not proof of filing error or fraud, and not proof of actual business collapse or recovery. Verify against audited statements.',
    })
  }

  // 9. Duplicate filing consolidation (informational traceability note)
  const dupIssues = findIssuesByCategory(dataQualityIssues, 'duplicate_filing')
  for (const issue of dupIssues) {
    push({
      id: `STORY-DUP-${issue.sourceFilingIds.join('-')}`,
      title: `Duplicate filing consolidated (${issue.sourceFilingIds.join(', ')})`,
      summary: `${issue.explanation} Every original raw occurrence remains inspectable in Source Filings.`,
      category: 'reconciliation',
      severity: 'info',
      evidenceKind: 'rule_based_observation',
      periods: issue.affectedPeriod ? [issue.affectedPeriod] : [],
      filingIds: issue.sourceFilingIds,
      issueIds: [issue.id],
      metrics: [],
      limitation: null,
    })
  }

  // 10. Unresolved loan chronology conflicts or open/unresolved loans
  for (const pair of loans.pairs) {
    if (pair.status === 'chronology_conflict' && pair.registration && pair.repayment) {
      const relatedIssue = loans.issues.find(
        (i) => i.category === 'loan_chronology' && i.sourceFilingIds.includes(pair.repayment!.id),
      )
      push({
        id: `STORY-LOAN-CONFLICT-${pair.repayment.id}-${pair.registration.id}`,
        title: `Unresolved loan chronology conflict (${pair.lender ?? 'Lender'})`,
        summary: `Repayment filing ${pair.repayment.id} (dated ${pair.repayment.filed.iso}) precedes loan registration filing ${pair.registration.id} (dated ${pair.registration.filed.iso}) for ${pair.lender ?? 'the reported lender'} (${pair.amountInr !== null ? formatInrExact(pair.amountInr) : 'Unavailable'}). Both original dates are preserved unchanged, and current debt status cannot be determined from these records.`,
        category: 'loans',
        severity: 'warning',
        evidenceKind: 'unresolved_uncertainty',
        periods: [pair.repayment.filed.iso, pair.registration.filed.iso],
        filingIds: pair.sourceFilingIds,
        issueIds: relatedIssue ? [relatedIssue.id] : [],
        metrics: [
          metric('Reported amount', pair.amountInr !== null ? formatInrReadable(pair.amountInr) : 'Unavailable', pair.amountInr),
          metric('Repayment date', pair.repayment.filed.iso),
          metric('Registration date', pair.registration.filed.iso),
          metric('Confirmed debt', 'Unresolved', null),
        ],
        limitation: 'Cannot conclude the company is debt-free or that the reported amount is currently outstanding without lender confirmation or official charge index verification.',
      })
    } else if (pair.status === 'registered_open' && pair.registration) {
      push({
        id: `STORY-LOAN-OPEN-${pair.registration.id}`,
        title: `Registered loan with no repayment filing (${pair.lender ?? 'Lender'})`,
        summary: pair.explanation,
        category: 'loans',
        severity: 'info',
        evidenceKind: 'reported_fact',
        periods: [pair.registration.filed.iso],
        filingIds: pair.sourceFilingIds,
        issueIds: [],
        metrics: [
          metric('Reported amount', pair.amountInr !== null ? formatInrReadable(pair.amountInr) : 'Unavailable', pair.amountInr),
        ],
        limitation: 'Recorded loan filings do not verify current outstanding balance or off-dataset repayments.',
      })
    }
  }

  // 11. Latest financial position
  if (
    summary.latestFinancialYear !== null &&
    summary.latestFilingId !== null &&
    summary.latestRevenueInr !== null &&
    summary.latestProfitInr !== null
  ) {
    const marginText =
      summary.latestProfitMarginPct !== null
        ? `${summary.latestProfitMarginPct.toFixed(2)}%`
        : 'Unavailable'
    const distortedNote = summary.latestGrowthDistortedBySuspiciousBase
      ? ` The calculated YoY revenue change (${summary.latestYoyRevenueGrowthPct !== null ? formatPct(summary.latestYoyRevenueGrowthPct) : 'Unavailable'}) compares against a flagged prior-year baseline and should not be interpreted as organic expansion.`
      : ''

    push({
      id: `STORY-LATEST-${summary.latestFilingId}`,
      title: `Latest reported position (${summary.latestFinancialYear})`,
      summary: `In ${summary.latestFinancialYear} (filing ${summary.latestFilingId}), ${company} reported revenue of ${formatInrReadable(summary.latestRevenueInr)} (${formatInrExact(summary.latestRevenueInr)}), profit of ${formatInrReadable(summary.latestProfitInr)} (${formatInrExact(summary.latestProfitInr)}), and a profit margin of ${marginText}.${distortedNote}`,
      category: 'latest_position',
      severity: summary.latestGrowthDistortedBySuspiciousBase || summary.latestIsSuspicious ? 'warning' : 'info',
      evidenceKind: 'calculated_metric',
      periods: [summary.latestFinancialYear],
      filingIds: [summary.latestFilingId],
      issueIds: summary.latestGrowthDistortedBySuspiciousBase
        ? scaleIssues.map((i) => i.id)
        : [],
      metrics: [
        metric('Latest revenue', formatInrReadable(summary.latestRevenueInr), summary.latestRevenueInr),
        metric('Latest profit', formatInrReadable(summary.latestProfitInr), summary.latestProfitInr),
        metric('Profit margin', marginText, summary.latestProfitMarginPct),
        metric(
          'YoY revenue',
          summary.latestYoyRevenueGrowthPct !== null ? formatPct(summary.latestYoyRevenueGrowthPct) : 'Unavailable',
          summary.latestYoyRevenueGrowthPct,
        ),
      ],
      limitation: summary.latestGrowthDistortedBySuspiciousBase
        ? 'YoY growth metrics are materially distorted by a suspicious prior-year reported scale; evaluate multi-year context alongside raw filings.'
        : 'Latest filing reflects reported figures only and is not a forward-looking forecast or independent audit opinion.',
    })
  }

  // 12. Latest observed shareholder count
  if (corporateEvents.latestObservedShareholders !== null) {
    const sh = corporateEvents.latestObservedShareholders
    push({
      id: `STORY-SHAREHOLDERS-${sh.filingId}`,
      title: `Latest observed shareholder count (${sh.financialYear})`,
      summary: `The latest available annual return (${sh.filingId}, filed ${sh.date} for ${sh.financialYear}) reports ${sh.count.toLocaleString('en-IN')} shareholders.`,
      category: 'governance',
      severity: 'info',
      evidenceKind: 'reported_fact',
      periods: [sh.financialYear],
      filingIds: [sh.filingId],
      issueIds: [],
      metrics: [
        metric('Observed shareholders', String(sh.count), sh.count),
        metric('Reporting FY', sh.financialYear),
      ],
      limitation: 'Reflects the latest observed annual return only — current shareholder count and ownership distribution are not verified.',
    })
  }

  // Build concise executive headline & summary
  const coverageLabel =
    summary.totalYearsInSeries > 0 && summary.coveragePct !== null
      ? `${summary.availableYearsCount} of ${summary.totalYearsInSeries} financial years (${summary.coveragePct.toFixed(2)}%)`
      : 'No annual accounts available'

  const headline =
    summary.latestFinancialYear !== null && summary.latestRevenueInr !== null
      ? `${company}: ${formatInrReadable(summary.latestRevenueInr)} latest reported revenue (${summary.latestFinancialYear})`
      : `${company}: corporate filing overview`

  const summaryParts: string[] = []
  if (corporateEvents.incorporationDate !== null) {
    summaryParts.push(`Incorporated on ${corporateEvents.incorporationDate}`)
  }
  if (
    summary.latestFinancialYear !== null &&
    summary.latestRevenueInr !== null &&
    summary.latestProfitInr !== null
  ) {
    const marginSnippet =
      summary.latestProfitMarginPct !== null
        ? ` (${summary.latestProfitMarginPct.toFixed(2)}% margin)`
        : ''
    summaryParts.push(
      `latest reconciled accounts for ${summary.latestFinancialYear} report ${formatInrReadable(summary.latestRevenueInr)} revenue and ${formatInrReadable(summary.latestProfitInr)} profit${marginSnippet}`,
    )
  }
  if (summary.totalYearsInSeries > 0) {
    summaryParts.push(
      `covering ${summary.availableYearsCount}/${summary.totalYearsInSeries} years${summary.missingYears.length > 0 ? ` (missing ${summary.missingYears.join(', ')})` : ''}`,
    )
  }
  const warningCount = dataQualityIssues.filter((i) => i.severity === 'warning' || i.severity === 'error' || i.severity === 'fatal').length
  if (warningCount > 0) {
    summaryParts.push(
      `${warningCount} data-quality warning${warningCount === 1 ? '' : 's'} require verification before drawing conclusions`,
    )
  }

  const executiveSummary =
    summaryParts.length > 0
      ? `${summaryParts.join('; ')}.`
      : `Parsed ${intelligence.processingStats.rawCount} raw filing(s) for ${company}.`

  const keyLimitations: string[] = [
    'All statements derive strictly from the supplied static corporate filings; no external databases, audits, or AI inferences are used.',
    'Heuristic anomaly thresholds indicate items worth verifying, not confirmed errors, fraud, or business distress.',
  ]
  if (summary.missingYears.length > 0) {
    keyLimitations.push(`Financial year(s) ${summary.missingYears.join(', ')} are missing and never estimated or zero-filled.`)
  }
  if (loans.hasChronologyConflict || loans.hasUnresolvedLoans) {
    keyLimitations.push('Loan obligations remain unresolved due to inconsistent or incomplete filing chronology.')
  }

  return {
    company,
    headline,
    executiveSummary,
    coverageLabel,
    insights,
    keyLimitations,
  }
}
