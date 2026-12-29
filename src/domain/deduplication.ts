import type {
  DuplicateGroupInfo,
  NormalizedFiling,
  ProcessingIssue,
} from './types.ts'

function canonicalSerialize(value: unknown): string {
  if (value === null || value === undefined) {
    return String(value)
  }
  if (typeof value !== 'object') {
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalSerialize(item)).join(',')}]`
  }
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  )
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalSerialize(v)}`).join(',')}}`
}

/**
 * Extracts normalized semantic fields used for duplicate equivalence comparison.
 * Presentation-only raw format differences (e.g. "29/10/2019" vs "2019-10-29", or "1 lakh" vs "100000 rupees")
 * are intentionally excluded so equivalent normalized filings consolidate deterministically.
 */
function buildSemanticSignatureMap(record: NormalizedFiling): Record<string, string> {
  const base: Record<string, string> = {
    form: canonicalSerialize(record.form),
    filed: canonicalSerialize(record.filed.iso),
    financialYear: canonicalSerialize(record.financialYear?.canonical ?? null),
    note: canonicalSerialize(record.note ?? null),
    extraFields: canonicalSerialize(record.extraFields),
  }

  switch (record.form) {
    case 'Incorporation':
      return {
        ...base,
        directors: canonicalSerialize(record.directors),
        capital_inr: canonicalSerialize(record.capital.inrValue),
      }
    case 'Accounts':
      return {
        ...base,
        revenue_inr: canonicalSerialize(record.revenue.inrValue),
        profit_inr: canonicalSerialize(record.profit.inrValue),
      }
    case 'Annual return':
      return {
        ...base,
        shareholders: canonicalSerialize(record.shareholders),
      }
    case 'Share allotment':
      return {
        ...base,
        shares: canonicalSerialize(record.shares),
        raised_inr: canonicalSerialize(record.raised.inrValue),
      }
    case 'Loan registered':
    case 'Loan repaid':
      return {
        ...base,
        lender: canonicalSerialize(record.lender),
        amount_inr: canonicalSerialize(record.amount.inrValue),
      }
    case 'Director joined':
    case 'Director left':
      return {
        ...base,
        name: canonicalSerialize(record.name),
      }
  }
}

function findDifferingFields(
  first: NormalizedFiling,
  other: NormalizedFiling,
): string[] {
  const sigA = buildSemanticSignatureMap(first)
  const sigB = buildSemanticSignatureMap(other)
  const keys = Array.from(new Set([...Object.keys(sigA), ...Object.keys(sigB)])).sort()
  return keys.filter((key) => sigA[key] !== sigB[key])
}

function compareCodeUnits(a: string, b: string): number {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

/**
 * Deterministic chronological sort:
 * 1. Normalized filing date (YYYY-MM-DD) ascending
 * 2. Filing identifier (code-unit order) ascending
 * 3. Original dataset index ascending
 */
export function sortNormalizedFilings(
  records: readonly NormalizedFiling[],
): NormalizedFiling[] {
  return [...records].sort((a, b) => {
    const dateCmp = compareCodeUnits(a.filed.iso, b.filed.iso)
    if (dateCmp !== 0) return dateCmp

    const idCmp = compareCodeUnits(a.id, b.id)
    if (idCmp !== 0) return idCmp

    return a.sourceRef.index - b.sourceRef.index
  })
}

export interface DeduplicationResult {
  readonly records: readonly NormalizedFiling[]
  readonly duplicates: readonly DuplicateGroupInfo[]
  readonly issues: readonly ProcessingIssue[]
  readonly equivalentDuplicatesRemoved: number
  readonly idConflictGroups: number
  readonly idConflictRecordCount: number
}

/**
 * Consolidates equivalent normalized records sharing the same filing identifier while preserving
 * all original source references. Conflicting records sharing an identifier are both retained.
 */
export function deduplicateNormalizedFilings(
  records: readonly NormalizedFiling[],
): DeduplicationResult {
  const groups = new Map<string, NormalizedFiling[]>()

  for (const record of records) {
    const existing = groups.get(record.id)
    if (existing !== undefined) {
      existing.push(record)
    } else {
      groups.set(record.id, [record])
    }
  }

  const output: NormalizedFiling[] = []
  const duplicates: DuplicateGroupInfo[] = []
  const issues: ProcessingIssue[] = []
  let equivalentDuplicatesRemoved = 0
  let idConflictGroups = 0
  let idConflictRecordCount = 0

  for (const [id, group] of groups.entries()) {
    const orderedGroup = [...group].sort((a, b) => a.sourceRef.index - b.sourceRef.index)

    if (orderedGroup.length === 1) {
      output.push(orderedGroup[0])
      continue
    }

    const first = orderedGroup[0]
    const differingFieldSet = new Set<string>()
    for (let i = 1; i < orderedGroup.length; i += 1) {
      for (const field of findDifferingFields(first, orderedGroup[i])) {
        differingFieldSet.add(field)
      }
    }

    const sourceIndices = orderedGroup.map((item) => item.sourceRef.index)
    const allSourceRefs = orderedGroup.map((item) => item.sourceRef)

    if (differingFieldSet.size === 0) {
      const consolidated: NormalizedFiling = {
        ...first,
        sourceRefs: allSourceRefs,
        hasIdConflict: false,
      }
      output.push(consolidated)
      equivalentDuplicatesRemoved += orderedGroup.length - 1

      duplicates.push({
        id,
        status: 'equivalent',
        keptSourceIndex: first.sourceRef.index,
        sourceIndices,
        differingFields: [],
      })

      const dateFormats = Array.from(
        new Set(orderedGroup.map((item) => item.filed.original)),
      )
      const formatNote =
        dateFormats.length > 1
          ? ` Original date strings: ${dateFormats.map((d) => `"${d}"`).join(', ')} (normalized to ${first.filed.iso}).`
          : ''

      issues.push({
        code: 'DUPLICATE_EQUIVALENT_CONSOLIDATED',
        severity: 'info',
        scope: 'record',
        recordId: id,
        sourceIndices,
        message: `Consolidated ${orderedGroup.length} equivalent occurrences of filing "${id}" (kept source index ${first.sourceRef.index}; preserved all source references).${formatNote}`,
      })
    } else {
      const differingFields = Array.from(differingFieldSet).sort()
      idConflictGroups += 1
      idConflictRecordCount += orderedGroup.length

      for (const item of orderedGroup) {
        output.push({
          ...item,
          sourceRefs: allSourceRefs,
          hasIdConflict: true,
        })
      }

      duplicates.push({
        id,
        status: 'conflict',
        keptSourceIndex: first.sourceRef.index,
        sourceIndices,
        differingFields,
      })

      issues.push({
        code: 'DUPLICATE_ID_CONFLICT',
        severity: 'error',
        scope: 'record',
        recordId: id,
        sourceIndices,
        message: `Filing identifier "${id}" appears ${orderedGroup.length} times with conflicting content in field(s): ${differingFields.join(', ')}. All occurrences were retained for review.`,
      })
    }
  }

  return {
    records: sortNormalizedFilings(output),
    duplicates,
    issues,
    equivalentDuplicatesRemoved,
    idConflictGroups,
    idConflictRecordCount,
  }
}
