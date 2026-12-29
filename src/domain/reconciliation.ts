import type {
  AccountRevisionDiff,
  AccountsReconciliationResult,
  DataQualityIssue,
  ReconciledAccount,
} from './intelligenceTypes.ts'
import type {
  NormalizedAccountsFiling,
  NormalizedFiling,
} from './types.ts'

const EXPLICIT_REVISION_PATTERN = /\brevised\b/i

function isExplicitRevision(filing: NormalizedAccountsFiling): boolean {
  return filing.note !== undefined && EXPLICIT_REVISION_PATTERN.test(filing.note)
}

function compareByDateThenIdThenIndex(
  a: NormalizedAccountsFiling,
  b: NormalizedAccountsFiling,
): number {
  if (a.filed.iso < b.filed.iso) return -1
  if (a.filed.iso > b.filed.iso) return 1
  if (a.id < b.id) return -1
  if (a.id > b.id) return 1
  return a.sourceRef.index - b.sourceRef.index
}

function sanitizeIdPart(value: string): string {
  return value.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function computeRevisionDiff(
  baseline: NormalizedAccountsFiling,
  selected: NormalizedAccountsFiling,
): AccountRevisionDiff {
  const revenueDeltaInr = selected.revenue.inrValue - baseline.revenue.inrValue
  const profitDeltaInr = selected.profit.inrValue - baseline.profit.inrValue
  const revenueDeltaPct =
    baseline.revenue.inrValue > 0
      ? (revenueDeltaInr / baseline.revenue.inrValue) * 100
      : null
  const profitDeltaPct =
    baseline.profit.inrValue > 0
      ? (profitDeltaInr / baseline.profit.inrValue) * 100
      : null

  return {
    baselineFilingId: baseline.id,
    selectedFilingId: selected.id,
    revenueDeltaInr,
    profitDeltaInr,
    revenueDeltaPct,
    profitDeltaPct,
  }
}

/**
 * Reconciles normalized annual Accounts filings into at most one authoritative filing per
 * financial year. Prefers explicitly marked revisions over originals and never guesses by
 * higher values or later filing dates alone.
 */
export function reconcileAnnualAccounts(
  records: readonly NormalizedFiling[],
): AccountsReconciliationResult {
  const accounts = records.filter(
    (record): record is NormalizedAccountsFiling => record.form === 'Accounts',
  )

  const rawAccountSourceIndices = new Set<number>()
  for (const account of accounts) {
    for (const ref of account.sourceRefs) {
      rawAccountSourceIndices.add(ref.index)
    }
  }
  const rawAccountsCount = rawAccountSourceIndices.size

  const byYear = new Map<string, NormalizedAccountsFiling[]>()
  for (const account of accounts) {
    const key = account.financialYear.canonical
    const existing = byYear.get(key)
    if (existing !== undefined) {
      existing.push(account)
    } else {
      byYear.set(key, [account])
    }
  }

  const orderedYears = Array.from(byYear.entries()).sort(
    ([, groupA], [, groupB]) =>
      groupA[0].financialYear.startYear - groupB[0].financialYear.startYear,
  )

  const reconciled: ReconciledAccount[] = []
  const selectedAccounts: NormalizedAccountsFiling[] = []
  const supersededAccounts: NormalizedAccountsFiling[] = []
  const unresolvedYears: string[] = []
  const issues: DataQualityIssue[] = []

  for (const [fyLabel, rawGroup] of orderedYears) {
    const candidates = [...rawGroup].sort(compareByDateThenIdThenIndex)
    const fy = candidates[0].financialYear
    const sourceFilingIds = candidates.map((c) => c.id)

    const hasIdConflict = candidates.some((c) => c.hasIdConflict)
    if (hasIdConflict) {
      unresolvedYears.push(fyLabel)
      reconciled.push({
        financialYear: fy,
        status: 'unresolved',
        selected: null,
        candidates,
        superseded: [],
        revisionDiff: null,
        reason: `Unresolved reconciliation for ${fyLabel}: conflicting filing identifier records exist and require manual verification.`,
        sourceFilingIds,
      })
      issues.push({
        id: `DQ-UNRESOLVED-${sanitizeIdPart(fyLabel)}`,
        category: 'unreconciled_accounts',
        severity: 'error',
        nature: 'unresolved_conflict',
        title: `Unresolved accounts for ${fyLabel}`,
        explanation: `Multiple conflicting records share a filing identifier in ${fyLabel} (${sourceFilingIds.join(', ')}). No filing was silently chosen.`,
        affectedPeriod: fyLabel,
        sourceFilingIds,
        supportingValues: { candidateCount: candidates.length },
        rule: 'Do not select an authoritative filing when identifier conflicts remain unresolved.',
        recommendedInterpretation:
          'Verify against the official corporate registry before using figures for this period.',
      })
      continue
    }

    if (candidates.length === 1) {
      const only = candidates[0]
      const revised = isExplicitRevision(only)
      selectedAccounts.push(only)
      reconciled.push({
        financialYear: fy,
        status: revised ? 'revised' : 'reported',
        selected: only,
        candidates,
        superseded: [],
        revisionDiff: null,
        reason: revised
          ? `Single explicitly revised Accounts filing (${only.id}) available for ${fyLabel}.`
          : `Single unique Accounts filing (${only.id}) available for ${fyLabel}.`,
        sourceFilingIds,
      })
      if (revised) {
        issues.push({
          id: `DQ-REVISED-${sanitizeIdPart(fyLabel)}-${only.id}`,
          category: 'revised_accounts',
          severity: 'info',
          nature: 'informational_event',
          title: `Revised accounts reported for ${fyLabel}`,
          explanation: `Filing ${only.id} is marked as "${only.note}". No earlier original filing for ${fyLabel} is present in the dataset.`,
          affectedPeriod: fyLabel,
          sourceFilingIds,
          supportingValues: {
            selectedRevenueInr: only.revenue.inrValue,
            selectedProfitInr: only.profit.inrValue,
          },
          rule: 'Accept explicitly marked revised accounts as authoritative when unambiguous.',
          recommendedInterpretation:
            'Confirm whether an earlier original filing was omitted from the dataset.',
        })
      }
      continue
    }

    const explicitRevisions = candidates.filter(isExplicitRevision)
    const originals = candidates.filter((c) => !isExplicitRevision(c))

    if (explicitRevisions.length === 0) {
      unresolvedYears.push(fyLabel)
      reconciled.push({
        financialYear: fy,
        status: 'unresolved',
        selected: null,
        candidates,
        superseded: [],
        revisionDiff: null,
        reason: `Unresolved reconciliation for ${fyLabel}: ${candidates.length} distinct filings (${sourceFilingIds.join(', ')}) exist with no explicit revision marker. Later date or higher figures are not assumed to supersede earlier filings.`,
        sourceFilingIds,
      })
      issues.push({
        id: `DQ-UNRESOLVED-${sanitizeIdPart(fyLabel)}`,
        category: 'unreconciled_accounts',
        severity: 'error',
        nature: 'unresolved_conflict',
        title: `Multiple unmarked accounts for ${fyLabel}`,
        explanation: `Filings ${sourceFilingIds.join(', ')} all report accounts for ${fyLabel}, but none carries an explicit revision note. No authoritative filing was guessed.`,
        affectedPeriod: fyLabel,
        sourceFilingIds,
        supportingValues: {
          candidates: candidates.map((c) => ({
            id: c.id,
            filed: c.filed.iso,
            revenueInr: c.revenue.inrValue,
            profitInr: c.profit.inrValue,
          })),
        },
        rule: 'Prefer explicitly revised filings only; never assume a later filing or higher figure is a revision.',
        recommendedInterpretation:
          'Obtain the filing acknowledgment or revision memo to determine which filing governs.',
      })
      continue
    }

    // One or more explicit revisions exist
    const sortedRevisions = [...explicitRevisions].sort(compareByDateThenIdThenIndex)
    const latestRevision = sortedRevisions[sortedRevisions.length - 1]
    const previousRevision =
      sortedRevisions.length > 1 ? sortedRevisions[sortedRevisions.length - 2] : null

    if (previousRevision !== null && previousRevision.filed.iso === latestRevision.filed.iso) {
      unresolvedYears.push(fyLabel)
      reconciled.push({
        financialYear: fy,
        status: 'unresolved',
        selected: null,
        candidates,
        superseded: [],
        revisionDiff: null,
        reason: `Unresolved reconciliation for ${fyLabel}: multiple explicitly revised filings (${previousRevision.id}, ${latestRevision.id}) share the same filing date (${latestRevision.filed.iso}).`,
        sourceFilingIds,
      })
      issues.push({
        id: `DQ-UNRESOLVED-${sanitizeIdPart(fyLabel)}`,
        category: 'unreconciled_accounts',
        severity: 'error',
        nature: 'unresolved_conflict',
        title: `Ambiguous same-day revisions for ${fyLabel}`,
        explanation: `Revised filings ${previousRevision.id} and ${latestRevision.id} for ${fyLabel} were both filed on ${latestRevision.filed.iso}. Precedence cannot be determined deterministically.`,
        affectedPeriod: fyLabel,
        sourceFilingIds,
        supportingValues: {
          tiedRevisionIds: [previousRevision.id, latestRevision.id],
          filedDate: latestRevision.filed.iso,
        },
        rule: 'When multiple revisions share the latest filing date, emit an unresolved conflict rather than guessing.',
        recommendedInterpretation:
          'Check filing timestamps or SRN sequence in the source registry to identify the final filing.',
      })
      continue
    }

    const superseded = candidates.filter((c) => c.id !== latestRevision.id)
    const baseline = originals.length > 0 ? originals[0] : sortedRevisions[0]
    const revisionDiff =
      baseline.id !== latestRevision.id
        ? computeRevisionDiff(baseline, latestRevision)
        : null

    selectedAccounts.push(latestRevision)
    supersededAccounts.push(...superseded)

    const reason =
      explicitRevisions.length === 1
        ? `Selected explicitly revised filing ${latestRevision.id} (filed ${latestRevision.filed.iso}) over ${superseded.map((s) => s.id).join(', ')}; superseded record(s) preserved.`
        : `Selected latest explicitly revised filing ${latestRevision.id} (filed ${latestRevision.filed.iso}) among ${explicitRevisions.length} revised filings; superseded ${superseded.map((s) => s.id).join(', ')}.`

    reconciled.push({
      financialYear: fy,
      status: 'revised',
      selected: latestRevision,
      candidates,
      superseded,
      revisionDiff,
      reason,
      sourceFilingIds,
    })

    issues.push({
      id: `DQ-REVISED-${sanitizeIdPart(fyLabel)}-${latestRevision.id}`,
      category: 'revised_accounts',
      severity: 'info',
      nature: 'informational_event',
      title: `Revised accounts selected for ${fyLabel}`,
      explanation: `${reason}${
        revisionDiff !== null
          ? ` Revenue changed by ${revisionDiff.revenueDeltaInr >= 0 ? '+' : ''}₹${revisionDiff.revenueDeltaInr.toLocaleString('en-IN')} and profit changed by ${revisionDiff.profitDeltaInr >= 0 ? '+' : ''}₹${revisionDiff.profitDeltaInr.toLocaleString('en-IN')} compared with ${revisionDiff.baselineFilingId}.`
          : ''
      }`,
      affectedPeriod: fyLabel,
      sourceFilingIds,
      supportingValues: {
        selectedFilingId: latestRevision.id,
        supersededFilingIds: superseded.map((s) => s.id),
        baselineFilingId: revisionDiff?.baselineFilingId ?? null,
        revenueDeltaInr: revisionDiff?.revenueDeltaInr ?? null,
        profitDeltaInr: revisionDiff?.profitDeltaInr ?? null,
      },
      rule: 'Select explicitly marked revised accounts over originals without summing them together.',
      recommendedInterpretation:
        'Routine revision — use selected figures for totals while keeping superseded filing history transparent.',
    })
  }

  return {
    reconciled,
    selectedAccounts,
    supersededAccounts,
    unresolvedYears,
    rawAccountsCount,
    uniqueAccountsCount: accounts.length,
    selectedAccountsCount: selectedAccounts.length,
    issues,
  }
}
