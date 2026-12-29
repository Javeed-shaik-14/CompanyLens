import {
  AlertTriangle,
  CheckCircle2,
  FileDiff,
  Info,
  MinusCircle,
  XCircle,
} from 'lucide-react'

export type BadgeTone =
  | 'positive'
  | 'negative'
  | 'warning'
  | 'info'
  | 'neutral'
  | 'accent'

interface StatusBadgeProps {
  readonly label: string
  readonly tone?: BadgeTone
  readonly icon?: 'check' | 'warning' | 'error' | 'info' | 'missing' | 'revised' | 'none'
  readonly className?: string
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  positive: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  negative: 'bg-rose-50 text-rose-800 border-rose-200',
  warning: 'bg-amber-50 text-amber-900 border-amber-200',
  info: 'bg-slate-100 text-slate-700 border-slate-200',
  neutral: 'bg-slate-50 text-slate-600 border-slate-200',
  accent: 'bg-teal-50 text-teal-800 border-teal-200',
}

function renderIcon(icon: StatusBadgeProps['icon']) {
  const cls = 'h-3.5 w-3.5 shrink-0'
  switch (icon) {
    case 'check':
      return <CheckCircle2 className={cls} aria-hidden="true" />
    case 'warning':
      return <AlertTriangle className={cls} aria-hidden="true" />
    case 'error':
      return <XCircle className={cls} aria-hidden="true" />
    case 'info':
      return <Info className={cls} aria-hidden="true" />
    case 'missing':
      return <MinusCircle className={cls} aria-hidden="true" />
    case 'revised':
      return <FileDiff className={cls} aria-hidden="true" />
    default:
      return null
  }
}

export function StatusBadge({
  label,
  tone = 'neutral',
  icon = 'none',
  className = '',
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      {renderIcon(icon)}
      <span>{label}</span>
    </span>
  )
}
