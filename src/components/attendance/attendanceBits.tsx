import { Badge } from '@/components/ui/badge'
import type { AttendanceRecord, AttendanceStatus } from '@/types'

export const STATUS_LABELS: Record<AttendanceStatus, string> = { present: 'On time', late: 'Late', absent: 'Absent' }

export function AttendanceBadge({ status }: { status: AttendanceStatus }) {
  const variant = status === 'present' ? 'success' : status === 'late' ? 'warning' : 'danger-soft'
  return <Badge variant={variant} shape="pill">{STATUS_LABELS[status]}</Badge>
}

/** "7h 45m" from decimal hours. */
export function hoursText(hours: number): string {
  const minutes = Math.max(0, Math.round(hours * 60))
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h === 0 ? `${m}m` : m === 0 ? `${h}h` : `${h}h ${m}m`
}

/** Hours for a record, counting up to `now` while the shift is still open. */
export function liveHours(record: AttendanceRecord, now: Date): number {
  if (record.clockOut || !record.clockIn) return record.hoursWorked
  return Math.max(0, (now.getTime() - new Date(record.clockIn).getTime()) / 3_600_000)
}
