import { useMemo, useState } from 'react'
import { FileText, Search } from 'lucide-react'
import {
  filterSourceOccurrences,
  type RawOccurrenceEntry,
} from '../../utils/sourceExplorer.ts'
import { formatDisplayDate } from '../../utils/formatters.ts'
import { StatusBadge } from '../common/StatusBadge.tsx'

interface SourceFilingsViewProps {
  readonly occurrences: readonly RawOccurrenceEntry[]
  readonly rawCount: number
  readonly uniqueCount: number
  readonly onInspectOccurrence: (filingId: string, sourceIndex: number | null) => void
}

export function SourceFilingsView({
  occurrences,
  rawCount,
  uniqueCount,
  onInspectOccurrence,
}: SourceFilingsViewProps) {
  const [viewMode, setViewMode] = useState<'raw' | 'canonical'>('raw')
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | RawOccurrenceEntry['status']>('all')

  const categories = useMemo(
    () => Array.from(new Set(occurrences.map((o) => o.form))).sort(),
    [occurrences],
  )

  const filtered = useMemo(
    () =>
      filterSourceOccurrences(occurrences, {
        viewMode,
        searchQuery,
        categoryFilter,
        statusFilter,
      }),
    [occurrences, viewMode, searchQuery, categoryFilter, statusFilter],
  )

  const renderStatus = (status: RawOccurrenceEntry['status']) => {
    switch (status) {
      case 'canonical':
        return <StatusBadge label="Canonical" tone="positive" icon="check" />
      case 'duplicate_consolidated':
        return <StatusBadge label="Duplicate (raw)" tone="info" icon="info" />
      case 'superseded':
        return <StatusBadge label="Superseded" tone="warning" icon="revised" />
      case 'id_conflict':
        return <StatusBadge label="ID Conflict" tone="negative" icon="error" />
      case 'invalid':
        return <StatusBadge label="Invalid" tone="negative" icon="error" />
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold tracking-wide text-teal-700 uppercase">
          Source Filings & Evidence
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy-900">
          Complete Audit Trail
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Inspect all {rawCount} original raw occurrences (including consolidated duplicates) or filter to the {uniqueCount} unique canonical records.
        </p>
      </header>

      {/* Controls */}
      <section className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-slate-200 p-0.5" role="group" aria-label="View mode">
            <button
              type="button"
              aria-pressed={viewMode === 'raw'}
              onClick={() => setViewMode('raw')}
              className={`rounded px-3 py-1.5 text-xs font-medium ${
                viewMode === 'raw'
                  ? 'bg-navy-900 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              All raw ({rawCount})
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'canonical'}
              onClick={() => setViewMode('canonical')}
              className={`rounded px-3 py-1.5 text-xs font-medium ${
                viewMode === 'canonical'
                  ? 'bg-navy-900 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              Unique canonical ({uniqueCount})
            </button>
          </div>

          <label className="sr-only" htmlFor="filing-search">
            Search filings
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="filing-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ID, category, lender, name..."
              className="w-full rounded-md border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 sm:min-w-56"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1.5 text-slate-600">
            <span>Type:</span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="all">All types</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-slate-600">
            <span>Status:</span>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | RawOccurrenceEntry['status'])
              }
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="all">All statuses</option>
              <option value="canonical">Canonical</option>
              <option value="duplicate_consolidated">Duplicate (raw)</option>
              <option value="superseded">Superseded</option>
              <option value="id_conflict">ID Conflict</option>
              <option value="invalid">Invalid</option>
            </select>
          </label>
        </div>
      </section>

      {/* Table */}
      <section className="rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <p className="border-b border-slate-100 px-4 py-1.5 text-[11px] text-slate-500 sm:hidden">
          Swipe horizontally to view all columns →
        </p>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-xs font-semibold tracking-wide text-slate-600 uppercase">
                <th className="px-4 py-3 whitespace-nowrap">Raw #</th>
                <th className="px-4 py-3 whitespace-nowrap">Filing ID</th>
                <th className="px-4 py-3 whitespace-nowrap">Type</th>
                <th className="px-4 py-3 whitespace-nowrap">Original Date</th>
                <th className="px-4 py-3 whitespace-nowrap">Normalized Date</th>
                <th className="px-4 py-3 whitespace-nowrap">FY</th>
                <th className="px-4 py-3 whitespace-nowrap">Status</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Evidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-sm text-slate-500">
                    No filings match your search or filters.
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => (
                  <tr
                    key={`${entry.filingId}-${entry.sourceIndex}`}
                    className={
                      entry.status === 'duplicate_consolidated'
                        ? 'bg-slate-50/70'
                        : entry.status === 'superseded'
                          ? 'bg-amber-50/20'
                          : 'hover:bg-slate-50/50'
                    }
                  >
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                      #{entry.sourceIndex}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {entry.filingId}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                      {entry.form}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {entry.originalDate}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                      {entry.normalizedDate ? formatDisplayDate(entry.normalizedDate) : 'Unavailable'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                      {entry.financialYear ?? '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {renderStatus(entry.status)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onInspectOccurrence(entry.filingId, entry.sourceIndex)}
                        className="inline-flex items-center gap-1 rounded border border-teal-200 bg-teal-50 px-2 py-1 text-xs font-medium text-teal-800 hover:bg-teal-100"
                      >
                        <FileText className="h-3 w-3" aria-hidden="true" />
                        Inspect JSON
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
