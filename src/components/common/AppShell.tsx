import { useCallback, useRef, useState, type ReactNode } from 'react'
import {
  Activity,
  BarChart3,
  Clock,
  FileSearch,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  ShieldAlert,
  X,
} from 'lucide-react'
import { useDialogA11y } from '../../hooks/useDialogA11y.ts'
import { NAV_ITEMS, type NavSection } from './navigationTypes.ts'

interface AppShellProps {
  readonly company: string
  readonly reportingRange: string
  readonly rawCount: number
  readonly uniqueCount: number
  readonly warningCount: number
  readonly activeSection: NavSection
  readonly onNavigate: (section: NavSection) => void
  readonly children: ReactNode
}

function navIcon(id: NavSection) {
  const cls = 'h-4 w-4 shrink-0'
  switch (id) {
    case 'overview':
      return <LayoutDashboard className={cls} aria-hidden="true" />
    case 'financials':
      return <BarChart3 className={cls} aria-hidden="true" />
    case 'timeline':
      return <Clock className={cls} aria-hidden="true" />
    case 'data-quality':
      return <ShieldAlert className={cls} aria-hidden="true" />
    case 'sources':
      return <FileSpreadsheet className={cls} aria-hidden="true" />
  }
}

export function AppShell({
  company,
  reportingRange,
  rawCount,
  uniqueCount,
  warningCount,
  activeSection,
  onNavigate,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const mobileDialogRef = useRef<HTMLDivElement | null>(null)
  const mobileCloseRef = useRef<HTMLButtonElement | null>(null)

  const closeMobileMenu = useCallback(() => {
    setMobileMenuOpen(false)
  }, [])

  useDialogA11y(mobileMenuOpen, mobileDialogRef, closeMobileMenu, mobileCloseRef)

  const handleSelect = (section: NavSection) => {
    onNavigate(section)
    setMobileMenuOpen(false)
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-md focus:bg-navy-900 focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col bg-navy-900 text-slate-100 border-r border-navy-800">
        <div className="border-b border-navy-800 px-5 py-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-teal-600 text-white">
              <FileSearch className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-base font-semibold tracking-tight text-white">
                CompanyLens
              </p>
              <p className="text-[11px] font-medium text-slate-300">
                Corporate filing intelligence
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  active
                    ? 'bg-teal-600/20 text-white ring-1 ring-inset ring-teal-400/40'
                    : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {navIcon(item.id)}
                  <span>{item.label}</span>
                </span>
                {item.id === 'data-quality' && warningCount > 0 ? (
                  <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-amber-200 tabular-nums">
                    {warningCount}
                  </span>
                ) : null}
              </button>
            )
          })}
        </nav>

        <div className="border-t border-navy-800 px-5 py-4 text-xs text-slate-300">
          <p className="flex items-center gap-1.5 font-medium text-slate-200">
            <Activity className="h-3.5 w-3.5 text-teal-400" aria-hidden="true" />
            Dataset Provenance
          </p>
          <p className="mt-1.5 text-slate-400">
            Static local JSON · Client-side deterministic pipeline
          </p>
          <p className="mt-1 tabular-nums text-slate-300">
            {rawCount} raw filings · {uniqueCount} unique records
          </p>
        </div>
      </aside>

      {/* Mobile slide-over nav */}
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-40 flex lg:hidden bg-slate-950/50"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false)
          }}
        >
          <div
            ref={mobileDialogRef}
            className="flex w-72 max-w-[85vw] flex-col bg-navy-900 text-slate-100 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-navy-800 px-4 py-4">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-teal-600 text-white">
                  <FileSearch className="h-4 w-4" aria-hidden="true" />
                </div>
                <span className="text-base font-semibold text-white">CompanyLens</span>
              </div>
              <button
                ref={mobileCloseRef}
                type="button"
                onClick={closeMobileMenu}
                aria-label="Close navigation menu"
                className="rounded-md p-1.5 text-slate-300 hover:bg-navy-800 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Mobile primary">
              {NAV_ITEMS.map((item) => {
                const active = activeSection === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2.5 text-left text-sm font-medium ${
                      active
                        ? 'bg-teal-600/20 text-white ring-1 ring-inset ring-teal-400/40'
                        : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {navIcon(item.id)}
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'data-quality' && warningCount > 0 ? (
                      <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-amber-200 tabular-nums">
                        {warningCount}
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </nav>
          </div>
        </div>
      ) : null}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-md border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-navy-900 sm:text-base">
                  {company}
                </p>
                <p className="truncate text-xs text-slate-500">
                  Reporting range: {reportingRange} · Fictional illustrative dataset
                </p>
              </div>
            </div>

            <div className="hidden items-center gap-2 sm:flex">
              <span className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 tabular-nums">
                {rawCount} raw → {uniqueCount} unique
              </span>
              {warningCount > 0 ? (
                <button
                  type="button"
                  onClick={() => handleSelect('data-quality')}
                  className="rounded border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100 tabular-nums"
                >
                  {warningCount} data-quality warnings
                </button>
              ) : null}
            </div>
          </div>

          {/* Horizontal scrollable section strip for tablet/mobile convenience */}
          <div className="flex gap-1 overflow-x-auto border-t border-slate-100 px-4 py-1.5 lg:hidden">
            {NAV_ITEMS.map((item) => {
              const active = activeSection === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                    active
                      ? 'bg-navy-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 outline-none sm:px-6 lg:px-8"
        >
          {children}
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 py-3 text-xs text-slate-500 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <span>
              CompanyLens · Deterministic client-side corporate filing analysis (no external AI or backend)
            </span>
            <span>
              Source: <code className="font-mono text-slate-600">/data/filings.json</code>
            </span>
          </div>
        </footer>
      </div>
    </div>
  )
}
