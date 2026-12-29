import type {
  DataQualityIssue,
  LoanPair,
  LoanReconciliationResult,
} from './intelligenceTypes.ts'
import type {
  NormalizedFiling,
  NormalizedLoanRegisteredFiling,
  NormalizedLoanRepaidFiling,
} from './types.ts'

function lenderAmountKey(lender: string, amountInr: number): string {
  return `${lender.trim().toLowerCase()}::${amountInr}`
}

function compareLoanEvents(
  a: NormalizedLoanRegisteredFiling | NormalizedLoanRepaidFiling,
  b: NormalizedLoanRegisteredFiling | NormalizedLoanRepaidFiling,
): number {
  if (a.filed.iso < b.filed.iso) return -1
  if (a.filed.iso > b.filed.iso) return 1
  if (a.id < b.id) return -1
  if (a.id > b.id) return 1
  return a.sourceRef.index - b.sourceRef.index
}

/**
 * Reconciles Loan registered and Loan repaid filings deterministically.
 * Matches only when lender (case-insensitive trimmed) and exact INR amount match unambiguously.
 * Never produces negative balances or hides chronology conflicts.
 */
export function reconcileLoanEvents(
  records: readonly NormalizedFiling[],
): LoanReconciliationResult {
  const registrations = records
    .filter((r): r is NormalizedLoanRegisteredFiling => r.form === 'Loan registered')
    .sort(compareLoanEvents)
  const repayments = records
    .filter((r): r is NormalizedLoanRepaidFiling => r.form === 'Loan repaid')
    .sort(compareLoanEvents)

  if (registrations.length === 0 && repayments.length === 0) {
    return {
      pairs: [],
      hasChronologyConflict: false,
      hasUnresolvedLoans: false,
      overallStatus: 'no_loan_filings',
      confirmedOutstandingInr: null,
      summary: 'No loan registration or repayment filings are present in this dataset.',
      issues: [],
    }
  }

  const groups = new Map<
    string,
    {
      lender: string
      amountInr: number
      regs: NormalizedLoanRegisteredFiling[]
      reps: NormalizedLoanRepaidFiling[]
    }
  >()

  for (const reg of registrations) {
    const key = lenderAmountKey(reg.lender, reg.amount.inrValue)
    const group = groups.get(key)
    if (group !== undefined) {
      group.regs.push(reg)
    } else {
      groups.set(key, {
        lender: reg.lender,
        amountInr: reg.amount.inrValue,
        regs: [reg],
        reps: [],
      })
    }
  }

  for (const rep of repayments) {
    const key = lenderAmountKey(rep.lender, rep.amount.inrValue)
    const group = groups.get(key)
    if (group !== undefined) {
      group.reps.push(rep)
    } else {
      groups.set(key, {
        lender: rep.lender,
        amountInr: rep.amount.inrValue,
        regs: [],
        reps: [rep],
      })
    }
  }

  const pairs: LoanPair[] = []
  const issues: DataQualityIssue[] = []
  let hasChronologyConflict = false
  let hasUnresolvedLoans = false
  let hasOpenReportedLoans = false

  for (const group of groups.values()) {
    const { lender, amountInr, regs, reps } = group
    const allIds = [...regs.map((r) => r.id), ...reps.map((r) => r.id)]

    if (regs.length === 1 && reps.length === 1) {
      const reg = regs[0]
      const rep = reps[0]
      const sourceFilingIds = [rep.id, reg.id]

      if (rep.filed.iso < reg.filed.iso) {
        hasChronologyConflict = true
        hasUnresolvedLoans = true

        pairs.push({
          pairId: `LOAN-${rep.id}-${reg.id}`,
          status: 'chronology_conflict',
          lender,
          amountInr,
          registration: reg,
          repayment: rep,
          candidateRegistrations: regs,
          candidateRepayments: reps,
          explanation: `Loan repayment ${rep.id} (dated ${rep.filed.iso}) precedes loan registration ${reg.id} (dated ${reg.filed.iso}) for ${lender} (₹${amountInr.toLocaleString('en-IN')}). Original dates were preserved; debt status is unresolved.`,
          sourceFilingIds,
          outstandingBalanceStatus: 'unresolved',
          outstandingBalanceInr: null,
        })

        issues.push({
          id: `DQ-LOAN-CHRONOLOGY-${rep.id}-${reg.id}`,
          category: 'loan_chronology',
          severity: 'warning',
          nature: 'data_quality_warning',
          title: `Loan repayment predates registration (${lender})`,
          explanation: `Filing ${rep.id} reports a repayment of ₹${amountInr.toLocaleString('en-IN')} to ${lender} on ${rep.filed.iso}, which is earlier than the loan registration filing ${reg.id} dated ${reg.filed.iso}. Neither date was altered.`,
          affectedPeriod: `${rep.filed.iso} / ${reg.filed.iso}`,
          sourceFilingIds,
          supportingValues: {
            lender,
            amountInr,
            repaymentFilingId: rep.id,
            repaymentDate: rep.filed.iso,
            registrationFilingId: reg.id,
            registrationDate: reg.filed.iso,
          },
          rule: 'Repayment date must not precede the matched loan registration date.',
          recommendedInterpretation:
            'Possible filing-date typo, delayed charge registration, or two separate loans of identical size. Confirm current debt status from lender certificates or charge register before concluding the company is debt-free.',
        })
      } else {
        pairs.push({
          pairId: `LOAN-${reg.id}-${rep.id}`,
          status: 'repaid',
          lender,
          amountInr,
          registration: reg,
          repayment: rep,
          candidateRegistrations: regs,
          candidateRepayments: reps,
          explanation: `Loan registration ${reg.id} (${reg.filed.iso}) is matched chronologically with repayment ${rep.id} (${rep.filed.iso}) for ${lender} (₹${amountInr.toLocaleString('en-IN')}).`,
          sourceFilingIds: [reg.id, rep.id],
          outstandingBalanceStatus: 'confirmed_repaid',
          outstandingBalanceInr: 0,
        })
      }
      continue
    }

    if (regs.length === 1 && reps.length === 0) {
      const reg = regs[0]
      hasOpenReportedLoans = true
      pairs.push({
        pairId: `LOAN-OPEN-${reg.id}`,
        status: 'registered_open',
        lender,
        amountInr,
        registration: reg,
        repayment: null,
        candidateRegistrations: regs,
        candidateRepayments: [],
        explanation: `Loan registration ${reg.id} (${reg.filed.iso}) for ${lender} (₹${amountInr.toLocaleString('en-IN')}) has no matching repayment filing in this dataset. Reported balance is unverified as a current liability.`,
        sourceFilingIds: [reg.id],
        outstandingBalanceStatus: 'reported_registered_unverified',
        outstandingBalanceInr: amountInr,
      })
      continue
    }

    if (regs.length === 0 && reps.length === 1) {
      const rep = reps[0]
      hasUnresolvedLoans = true
      pairs.push({
        pairId: `LOAN-UNMATCHED-${rep.id}`,
        status: 'repayment_unmatched',
        lender,
        amountInr,
        registration: null,
        repayment: rep,
        candidateRegistrations: [],
        candidateRepayments: reps,
        explanation: `Loan repayment ${rep.id} (${rep.filed.iso}) for ${lender} (₹${amountInr.toLocaleString('en-IN')}) has no matching registration filing in this dataset.`,
        sourceFilingIds: [rep.id],
        outstandingBalanceStatus: 'unresolved',
        outstandingBalanceInr: null,
      })
      issues.push({
        id: `DQ-LOAN-UNMATCHED-${rep.id}`,
        category: 'loan_unmatched',
        severity: 'warning',
        nature: 'data_quality_warning',
        title: `Unmatched loan repayment (${lender})`,
        explanation: `Repayment filing ${rep.id} dated ${rep.filed.iso} for ₹${amountInr.toLocaleString('en-IN')} has no corresponding registration filing. No negative balance was calculated.`,
        affectedPeriod: rep.filed.iso,
        sourceFilingIds: [rep.id],
        supportingValues: { lender, amountInr, repaymentDate: rep.filed.iso },
        rule: 'Every repayment must match a registration before computing a loan balance.',
        recommendedInterpretation:
          'Check for missing historical filings prior to dataset coverage.',
      })
      continue
    }

    // Multiple registrations and/or repayments sharing the same lender & amount: ambiguous!
    hasUnresolvedLoans = true
    pairs.push({
      pairId: `LOAN-AMBIGUOUS-${allIds.join('-')}`,
      status: 'ambiguous',
      lender,
      amountInr,
      registration: null,
      repayment: null,
      candidateRegistrations: regs,
      candidateRepayments: reps,
      explanation: `Multiple loan filings (${regs.length} registrations, ${reps.length} repayments) share lender "${lender}" and amount ₹${amountInr.toLocaleString('en-IN')}. Pairing cannot be determined unambiguously without unique facility identifiers.`,
      sourceFilingIds: allIds,
      outstandingBalanceStatus: 'unresolved',
      outstandingBalanceInr: null,
    })
    issues.push({
      id: `DQ-LOAN-AMBIGUOUS-${allIds.join('-')}`,
      category: 'loan_ambiguous',
      severity: 'warning',
      nature: 'unresolved_conflict',
      title: `Ambiguous loan event pairing (${lender})`,
      explanation: `${regs.length} registrations and ${reps.length} repayments report the same lender ("${lender}") and amount (₹${amountInr.toLocaleString('en-IN')}). No automatic match was guessed.`,
      affectedPeriod: null,
      sourceFilingIds: allIds,
      supportingValues: {
        lender,
        amountInr,
        registrationIds: regs.map((r) => r.id),
        repaymentIds: reps.map((r) => r.id),
      },
      rule: 'Do not match multiple candidate loans solely on lender and identical amount.',
      recommendedInterpretation:
        'Verify individual charge/loan reference IDs in the MCA charge index.',
    })
  }

  let overallStatus: LoanReconciliationResult['overallStatus']
  let confirmedOutstandingInr: number | null
  let summary: string

  if (hasUnresolvedLoans) {
    overallStatus = 'unresolved'
    confirmedOutstandingInr = null
    summary = hasChronologyConflict
      ? 'Loan status is unresolved due to a chronology inconsistency where a repayment predates its matching registration. Neither a debt-free status nor a confirmed outstanding balance can be asserted.'
      : 'Loan status is unresolved due to unmatched or ambiguous loan filings.'
  } else if (hasOpenReportedLoans) {
    overallStatus = 'open_loans_reported'
    confirmedOutstandingInr = pairs.reduce(
      (sum, p) => sum + (p.outstandingBalanceInr ?? 0),
      0,
    )
    summary =
      'One or more registered loans have no matching repayment filing. Figures reflect recorded filings rather than verified current liabilities.'
  } else {
    overallStatus = 'clear'
    confirmedOutstandingInr = 0
    summary =
      'All recorded loan registrations are chronologically paired with matching repayment filings.'
  }

  return {
    pairs,
    hasChronologyConflict,
    hasUnresolvedLoans,
    overallStatus,
    confirmedOutstandingInr,
    summary,
    issues,
  }
}
