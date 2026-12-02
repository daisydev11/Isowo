import { Eye } from 'lucide-react'
import type { DataTableColumn } from '@/components/shared'
import type { ActivityLogEntry } from '@/types'
import { formatDateTime } from '@/utils/format'
import { ACTION_LABELS, ActionPill, hasDetails, shortId, StatusText } from './activityBits'

export const ACTIVITY_SORT_OPTIONS = [
  { value: 'time:desc', label: 'Newest first' },
  { value: 'time:asc', label: 'Oldest first' },
  { value: 'user:asc', label: 'User: A to Z' },
  { value: 'action:asc', label: 'Action: A to Z' },
]

export function activitySortValue(row: ActivityLogEntry, key: string): string {
  switch (key) {
    case 'user': return row.userName.toLowerCase()
    case 'action': return ACTION_LABELS[row.action]
    case 'status': return row.status
    case 'resource': return row.resourceType
    default: return row.createdAt
  }
}

export const activitySearchText = (row: ActivityLogEntry) => `${row.userName} ${row.userEmail} ${ACTION_LABELS[row.action]} ${row.action} ${row.resourceType} ${row.resourceId ?? ''} ${row.summary ?? ''}`

/** A successful sign-in reads "Login" in the Resource column; other session entries read "Session". */
const resourceLabel = (row: ActivityLogEntry) => (row.action === 'AUTH_ATTEMPT' && row.status === 'success' && /logged in/i.test(row.summary ?? '') ? 'Login' : row.resourceType)

export function activityColumns(onView: (entry: ActivityLogEntry) => void): DataTableColumn<ActivityLogEntry>[] {
  return [
    {
      key: 'user', header: 'User', sortable: true,
      cell: (row) => (
        <div className="min-w-[180px] max-w-[280px]">
          <p className="truncate text-[15px] font-medium">{row.userName}</p>
          <p className="truncate text-[13px] text-muted-foreground">{row.userEmail}</p>
        </div>
      ),
    },
    { key: 'action', header: 'Action', sortable: true, cell: (row) => <ActionPill entry={row} /> },
    { key: 'time', header: 'Time', sortable: true, cell: (row) => <span className="tabular whitespace-nowrap text-muted-foreground">{formatDateTime(row.createdAt)}</span> },
    { key: 'status', header: 'Status', sortable: true, cell: (row) => <StatusText status={row.status} /> },
    {
      key: 'resource', header: 'Resource', sortable: true,
      cell: (row) => (
        <div>
          <p className="whitespace-nowrap text-muted-foreground">{resourceLabel(row)}</p>
          {row.resourceId && <p className="font-mono text-xs text-muted-foreground/80" title={row.resourceId}>{shortId(row.resourceId)}</p>}
        </div>
      ),
    },
    {
      key: 'details', header: 'Details',
      cell: (row) =>
        hasDetails(row) ? (
          <button type="button" onClick={() => onView(row)} aria-label={`View details: ${ACTION_LABELS[row.action]} ${row.resourceType}`} className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
            <Eye className="size-4" /> View
          </button>
        ) : (
          <span className="pl-1.5 text-muted-foreground" aria-label="No details">—</span>
        ),
    },
  ]
}
