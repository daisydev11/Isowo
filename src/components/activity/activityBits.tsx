import { CircleCheck, CircleX } from 'lucide-react'
import type { ActivityAction, ActivityLogEntry } from '@/types'
import { cn } from '@/utils/cn'

export const ACTION_LABELS: Record<ActivityAction, string> = {
  AUTH_ATTEMPT: 'Auth attempt', LOGOUT: 'Logout', CREATE: 'Create', UPDATE: 'Update', DELETE: 'Delete', ARCHIVE: 'Archive', RESTORE: 'Restore',
  SALE: 'Sale', CASH_REGISTER_OPEN: 'Cash register open', CASH_REGISTER_CLOSE: 'Cash register close', CLOCK_IN: 'Clock in', CLOCK_OUT: 'Clock out',
  EXPORT: 'Export', IMPORT: 'Import',
}

const AUTH_ACTIONS: ActivityAction[] = ['AUTH_ATTEMPT', 'LOGOUT']

/** Grey for sign-ins and sign-outs, green for changes that worked, red for anything that failed. */
export function ActionPill({ entry }: { entry: Pick<ActivityLogEntry, 'action' | 'status'> }) {
  const tone = entry.status === 'failed'
    ? 'border-destructive/20 bg-destructive/10 text-destructive dark:text-red-300'
    : AUTH_ACTIONS.includes(entry.action)
      ? 'border-card-border bg-muted text-foreground/80'
      : 'border-success/20 bg-success/15 text-success'
  return (
    <span className={cn('inline-flex h-7 items-center whitespace-nowrap rounded-md border px-2.5 text-xs font-bold uppercase tracking-[0.3px]', tone)}>
      {ACTION_LABELS[entry.action]}
    </span>
  )
}

export function StatusText({ status }: { status: ActivityLogEntry['status'] }) {
  return status === 'success' ? (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-success"><CircleCheck className="size-4" /> Success</span>
  ) : (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-destructive dark:text-red-300"><CircleX className="size-4" /> Failed</span>
  )
}

export const shortId = (id: string) => (id.length > 18 ? `${id.slice(0, 18)}…` : id)

/** Plain sign-ins have nothing more to show, so their Details cell is a dash. */
export function hasDetails(entry: ActivityLogEntry): boolean {
  return Boolean(entry.resourceId || entry.details || entry.status === 'failed' || (entry.summary && entry.resourceType !== 'Session'))
}
