import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Tooltip } from '@/components/ui/tooltip'
import type { AttendanceRecord, AttendanceStatus } from '@/types'
import { cn } from '@/utils/cn'
import { dayKey } from '@/utils/date'
import { formatTime } from '@/utils/format'
import { STATUS_LABELS } from './attendanceBits'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const TONE: Record<AttendanceStatus, string> = {
  present: 'bg-success/15 text-success',
  late: 'bg-warning/15 text-warning',
  absent: 'bg-destructive/10 text-destructive dark:text-red-300',
}
const DOT: Record<AttendanceStatus, string> = { present: 'bg-success', late: 'bg-warning', absent: 'bg-destructive' }

/** A month at a glance: each day is tinted by how the shift went. */
export function AttendanceCalendar({ records }: { records: AttendanceRecord[] }) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const byDay = useMemo(() => new Map(records.map((r) => [r.date, r])), [records])
  const today = dayKey(new Date())
  const isCurrentMonth = month.getFullYear() === new Date().getFullYear() && month.getMonth() === new Date().getMonth()

  const cells = useMemo(() => {
    const lead = (month.getDay() + 6) % 7 // Monday first
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
    return [...Array.from({ length: lead }, () => null), ...Array.from({ length: count }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))]
  }, [month])
  const shift = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1))

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2>
        <div className="flex gap-1.5">
          <Button variant="outline" size="icon-sm" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft /></Button>
          <Button variant="outline" size="icon-sm" aria-label="Next month" disabled={isCurrentMonth} onClick={() => shift(1)}><ChevronRight /></Button>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-7 gap-1 text-center sm:gap-1.5">
        {WEEKDAYS.map((day) => <span key={day} className="pb-1 text-xs font-medium text-muted-foreground">{day}</span>)}
        {cells.map((date, i) => {
          if (!date) return <span key={`blank-${i}`} />
          const key = dayKey(date)
          const record = byDay.get(key)
          const cell = (
            <span
              className={cn(
                'tabular flex aspect-square max-h-12 w-full items-center justify-center rounded-lg text-sm font-medium',
                record ? TONE[record.status] : key > today ? 'text-muted-foreground/45' : 'text-muted-foreground',
                key === today && 'ring-2 ring-primary ring-offset-1 ring-offset-card',
              )}
              aria-label={`${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}${record ? `: ${STATUS_LABELS[record.status]}` : ''}`}
            >
              {date.getDate()}
            </span>
          )
          if (!record) return <span key={key}>{cell}</span>
          const tip = `${STATUS_LABELS[record.status]}${record.clockIn ? ` · in ${formatTime(record.clockIn)}` : ''}${record.clockOut ? ` · out ${formatTime(record.clockOut)}` : ''}`
          return <Tooltip key={key} content={tip}><button type="button" className="rounded-lg">{cell}</button></Tooltip>
        })}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-muted-foreground">
        {(Object.keys(STATUS_LABELS) as AttendanceStatus[]).map((status) => (
          <li key={status} className="flex items-center gap-1.5"><span className={cn('size-2 rounded-full', DOT[status])} /> {STATUS_LABELS[status]}</li>
        ))}
      </ul>
    </Card>
  )
}
