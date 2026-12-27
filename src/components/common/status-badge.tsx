import { cn } from '@/lib/utils'

type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger'

const TONES: Record<Tone, string> = {
  neutral: 'bg-muted text-muted-foreground',
  info: 'bg-secondary text-secondary-foreground',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-destructive',
}

const BY_TONE: Record<Exclude<Tone, 'neutral'>, string[]> = {
  success: ['Approved', 'Verified', 'Conducted', 'Present', 'Done', 'Selected'],
  info: ['Applied', 'Open', 'In progress', 'Shortlisted'],
  warning: ['Proposed', 'Pending', 'Returned', 'In review', 'To verify'],
  danger: ['Rejected', 'Absent', 'Overdue', 'Declined', 'Not selected'],
}
const LOOKUP = new Map<string, Tone>(Object.entries(BY_TONE).flatMap(([tone, names]) => names.map((n) => [n, tone as Tone] as const)))

/** One badge for every status in the portal, so a word always has the same colour. */
export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span className={cn('inline-flex h-6 w-fit shrink-0 items-center gap-1.5 rounded-sm px-2 text-xs font-medium whitespace-nowrap', TONES[LOOKUP.get(status) ?? 'neutral'], className)}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {status}
    </span>
  )
}
