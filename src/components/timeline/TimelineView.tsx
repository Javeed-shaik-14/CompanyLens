import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Building2,
  Coins,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Landmark,
  UserMinus,
  UserPlus,
} from 'lucide-react'
import type { CompanyIntelligence, CorporateEventType } from '../../domain/index.ts'
import { formatDisplayDate, formatExactInr } from '../../utils/formatters.ts'
import { StatusBadge } from '../common/StatusBadge.tsx'

interface TimelineViewProps {
  readonly intelligence: CompanyIntelligence
  readonly onInspectFiling: (filingId: string) => void
}

const EVENT_TYPE_META: Record<CorporateEventType, { label: string; badgeClass: string }> = {
  incorporation: { label: 'Incorporation', badgeClass: 'bg-navy-900 text-white' },
  accounts_filed: { label: 'Accounts', badgeClass: 'bg-teal-700 text-white' },
  annual_return: { label: 'Annual return', badgeClass: 'bg-slate-600 text-white' },
  share_allotment: { label: 'Share allotment', badgeClass: 'bg-sky-700 text-white' },
  director_joined: { label: 'Director joined', badgeClass: 'bg-emerald-700 text-white' },
  director_left: { label: 'Director left', badgeClass: 'bg-rose-700 text-white' },
  loan_registered: { label: 'Loan registered', badgeClass: 'bg-indigo-700 text-white' },
  loan_repaid: { label: 'Loan repaid', badgeClass: 'bg-amber-600 text-white' },
}

function eventIcon(type: CorporateEventType) {
  const cls = 'h-4 w-4'
  switch (type) {
    case 'incorporation':
      return <Building2 className={cls} aria-hidden="true" />
    case 'accounts_filed':
      return <FileSpreadsheet className={cls} aria-hidden="true" />
    case 'annual_return':
      return <FileCheck2 className={cls} aria-hidden="true" />
    case 'share_allotment':
      return <Coins className={cls} aria-hidden="true" />
    case 'director_joined':
      return <UserPlus className={cls} aria-hidden="true" />
    case 'director_left':
      return <UserMinus className={cls} aria-hidden="true" />
    case 'loan_registered':
    case 'loan_repaid':
      return <Landmark className={cls} aria-hidden="true" />
  }
}

export function TimelineView({
  intelligence,
  onInspectFiling,
}: TimelineViewProps) {
  const [selectedType, setSelectedType] = useState<CorporateEventType | 'all'>('all')
  const { corporateEvents, loans, duplicates } = intelligence

  const dupIds = useMemo(
    () => new Set(duplicates.filter((d) => d.status === 'equivalent').map((d) => d.id)),
    [duplicates],
  )

  const availableTypes = useMemo(() => {
    const present = new Set<CorporateEventType>(corporateEvents.events.map((e) => e.type))
    return Array.from(present)
  }, [corporateEvents.events])

  const filteredEvents = useMemo(
    () =>
      selectedType === 'all'
        ? corporateEvents.events
        : corporateEvents.events.filter((e) => e.type === selectedType),
    [corporateEvents.events, selectedType],
  )

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold tracking-wide text-teal-700 uppercase">
          Company Timeline & Governance
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy-900">
          Corporate Events, Governance & Loan Evidence
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {corporateEvents.events.length} unique chronological events traceable to all {intelligence.sourceTraceabilityCount} raw source occurrences. Chronology inconsistencies are preserved transparently.
        </p>
      </header>

      {/* Governance & Loan Intelligence Grid */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <h2 className="text-base font-semibold text-slate-900">
            Governance & Capital Observations
          </h2>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2 text-sm">
            <div className="rounded border border-slate-100 bg-slate-50 p-3">
              <dt className="text-xs text-slate-500">Incorporation date</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {formatDisplayDate(corporateEvents.incorporationDate)}
              </dd>
            </div>
            <div className="rounded border border-slate-100 bg-slate-50 p-3">
              <dt className="text-xs text-slate-500">Initial reported capital</dt>
              <dd className="mt-0.5 font-medium text-slate-900 tabular-nums">
                {formatExactInr(corporateEvents.initialCapitalInr)}
              </dd>
            </div>
            <div className="rounded border border-slate-100 bg-slate-50 p-3 sm:col-span-2">
              <dt className="text-xs text-slate-500">Initial directors (historical)</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {corporateEvents.initialDirectors.length > 0
                  ? corporateEvents.initialDirectors.join(', ')
                  : 'Unavailable'}
              </dd>
            </div>
            <div className="rounded border border-slate-100 bg-slate-50 p-3">
              <dt className="text-xs text-slate-500">Observed share allotment</dt>
              <dd className="mt-0.5 font-medium text-slate-900 tabular-nums">
                {corporateEvents.totalObservedAllotmentShares.toLocaleString('en-IN')} shares
                <div className="text-xs font-normal text-slate-600">
                  Raised: {formatExactInr(corporateEvents.totalObservedAllotmentRaisedInr)}
                </div>
              </dd>
            </div>
            <div className="rounded border border-slate-100 bg-slate-50 p-3">
              <dt className="text-xs text-slate-500">Latest observed shareholders</dt>
              <dd className="mt-0.5 font-medium text-slate-900 tabular-nums">
                {corporateEvents.latestObservedShareholders ? (
                  <>
                    {corporateEvents.latestObservedShareholders.count}{' '}
                    <span className="text-xs font-normal text-slate-600">
                      ({corporateEvents.latestObservedShareholders.financialYear}, unverified current)
                    </span>
                  </>
                ) : (
                  'Unavailable'
                )}
              </dd>
            </div>
          </dl>

          {corporateEvents.directorEvents.length > 0 ? (
            <div className="mt-4">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Recorded Director Changes
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs">
                {corporateEvents.directorEvents.map((de) => (
                  <li
                    key={`${de.filingId}-${de.action}`}
                    className="flex items-center justify-between gap-2 rounded border border-slate-100 px-3 py-1.5"
                  >
                    <span>
                      <strong className="text-slate-900">{de.name}</strong>{' '}
                      <span className={de.action === 'joined' ? 'text-emerald-700' : 'text-rose-700'}>
                        {de.action}
                      </span>{' '}
                      on {formatDisplayDate(de.date)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspectFiling(de.filingId)}
                      className="font-mono text-teal-800 hover:underline"
                    >
                      {de.filingId}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <ul className="mt-4 space-y-1 text-xs text-slate-500">
            {corporateEvents.interpretationNotes.map((note, idx) => (
              <li key={idx}>• {note}</li>
            ))}
          </ul>
        </section>

        {/* Loan Reconciliation Panel */}
        <section
          className={`rounded-lg border p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${
            loans.hasChronologyConflict || loans.hasUnresolvedLoans
              ? 'border-amber-200 bg-amber-50/40'
              : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              Loan Event Reconciliation
            </h2>
            {loans.overallStatus === 'unresolved' ? (
              <StatusBadge label="Unresolved" tone="warning" icon="warning" />
            ) : loans.overallStatus === 'clear' ? (
              <StatusBadge label="Paired" tone="positive" icon="check" />
            ) : (
              <StatusBadge label={loans.overallStatus.replace(/_/g, ' ')} tone="info" icon="info" />
            )}
          </div>

          <p className="mt-2 text-sm text-slate-700">{loans.summary}</p>

          <div className="mt-4 space-y-3">
            {loans.pairs.length === 0 ? (
              <p className="text-xs text-slate-500">No loan filings in dataset.</p>
            ) : (
              loans.pairs.map((pair) => (
                <article
                  key={pair.pairId}
                  className="rounded-md border border-slate-200 bg-white p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {pair.lender ?? 'Unknown lender'} · {formatExactInr(pair.amountInr)}
                    </span>
                    <StatusBadge
                      label={
                        pair.status === 'chronology_conflict'
                          ? 'Chronology conflict'
                          : pair.status
                      }
                      tone={pair.status === 'chronology_conflict' ? 'warning' : 'info'}
                      icon={pair.status === 'chronology_conflict' ? 'warning' : 'info'}
                    />
                  </div>

                  <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                    {pair.repayment ? (
                      <div className="rounded border border-amber-200 bg-amber-50 p-2.5">
                        <dt className="font-medium text-amber-900">Repayment filing</dt>
                        <dd className="mt-1 flex items-center justify-between gap-2">
                          <span className="font-mono text-slate-900">
                            {formatDisplayDate(pair.repayment.filed.iso)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onInspectFiling(pair.repayment!.id)}
                            className="font-mono font-medium text-teal-800 hover:underline"
                          >
                            {pair.repayment.id}
                          </button>
                        </dd>
                      </div>
                    ) : null}
                    {pair.registration ? (
                      <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                        <dt className="font-medium text-slate-700">Registration filing</dt>
                        <dd className="mt-1 flex items-center justify-between gap-2">
                          <span className="font-mono text-slate-900">
                            {formatDisplayDate(pair.registration.filed.iso)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onInspectFiling(pair.registration!.id)}
                            className="font-mono font-medium text-teal-800 hover:underline"
                          >
                            {pair.registration.id}
                          </button>
                        </dd>
                      </div>
                    ) : null}
                  </dl>

                  <p className="mt-3 text-xs leading-relaxed text-slate-600">
                    {pair.explanation}
                  </p>

                  {pair.status === 'chronology_conflict' ? (
                    <div className="mt-3 flex items-start gap-2 rounded bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                      <span>
                        Confirmed outstanding debt: <strong>Unavailable / Unresolved</strong>. Do not assume debt-free or outstanding status without lender verification.
                      </span>
                    </div>
                  ) : null}
                </article>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Filterable Chronological Event List */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Chronological Filing Timeline ({filteredEvents.length})
          </h2>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter timeline events by category">
            <button
              type="button"
              aria-pressed={selectedType === 'all'}
              onClick={() => setSelectedType('all')}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                selectedType === 'all'
                  ? 'border-navy-900 bg-navy-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              All events
            </button>
            {availableTypes.map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={selectedType === type}
                onClick={() => setSelectedType(type)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                  selectedType === type
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {EVENT_TYPE_META[type].label}
              </button>
            ))}
          </div>
        </div>

        <ol className="relative mt-5 space-y-4 border-l border-slate-200 pl-6">
          {filteredEvents.map((evt) => {
            const meta = EVENT_TYPE_META[evt.type]
            const isDup = dupIds.has(evt.sourceFilingId)
            return (
              <li key={evt.id} className="relative">
                <span
                  className={`absolute -left-[35px] flex h-7 w-7 items-center justify-center rounded-full ring-4 ring-white ${meta.badgeClass}`}
                >
                  {eventIcon(evt.type)}
                </span>
                <div className="rounded-md border border-slate-200 bg-white p-3.5 hover:border-slate-300">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <time
                          dateTime={evt.date}
                          className="font-mono text-xs font-medium text-slate-500"
                        >
                          {formatDisplayDate(evt.date)}
                        </time>
                        <StatusBadge label={meta.label} tone="neutral" />
                        {evt.financialYear ? (
                          <StatusBadge label={evt.financialYear} tone="info" />
                        ) : null}
                        {isDup ? (
                          <StatusBadge
                            label={`${evt.sourceRefs.length} raw occurrences consolidated`}
                            tone="info"
                            icon="info"
                          />
                        ) : null}
                      </div>
                      <h3 className="mt-1.5 text-sm font-semibold text-slate-900">
                        {evt.title}
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                        {evt.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onInspectFiling(evt.sourceFilingId)}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-teal-200 bg-teal-50 px-2 py-1 font-mono text-xs font-medium text-teal-800 hover:bg-teal-100"
                    >
                      <FileText className="h-3 w-3" aria-hidden="true" />
                      {evt.sourceFilingId}
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}
