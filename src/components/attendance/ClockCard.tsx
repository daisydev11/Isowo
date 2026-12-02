import { LogIn, LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useAppMutation } from '@/hooks/useAppMutation'
import { clockIn, clockOut } from '@/services'
import type { AttendanceRecord } from '@/types'
import { formatLongDate, formatTime } from '@/utils/format'
import { AttendanceBadge, hoursText, liveHours } from './attendanceBits'

function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  return now
}

export interface ClockCardProps {
  today: AttendanceRecord | null
  /** 24h HH:mm the store opens, and the grace period before a clock-in counts as late. */
  openingTime?: string
  lateAfterMinutes?: number
}

function openingText(openingTime: string): string {
  const [h, m] = openingTime.split(':').map(Number)
  const d = new Date()
  d.setHours(h || 0, m || 0, 0, 0)
  return formatTime(d)
}

export function ClockCard({ today, openingTime, lateAfterMinutes }: ClockCardProps) {
  const now = useNow()
  const start = useAppMutation(clockIn, {
    success: (record) => ({ title: 'Clocked in', detail: record.status === 'late' ? `Recorded at ${formatTime(record.clockIn ?? new Date())}, after the late mark.` : `Recorded at ${formatTime(record.clockIn ?? new Date())}. Have a good shift.` }),
    errorTitle: 'Could not clock in',
  })
  const stop = useAppMutation(clockOut, {
    success: (record) => ({ title: 'Clocked out', detail: `You worked ${hoursText(record.hoursWorked)} today.` }),
    errorTitle: 'Could not clock out',
  })

  const state = !today?.clockIn ? 'out' : today.clockOut ? 'done' : 'in'
  const headline = state === 'out' ? 'You have not clocked in today' : state === 'in' ? `Clocked in at ${formatTime(today?.clockIn ?? now)}` : `Shift finished at ${formatTime(today?.clockOut ?? now)}`
  const detail =
    state === 'out'
      ? openingTime ? `The store opens at ${openingText(openingTime)}. Clock-ins more than ${lateAfterMinutes ?? 0} minutes after that count as late.` : 'Clock in when you start your shift.'
      : state === 'in'
        ? `${hoursText(liveHours(today as AttendanceRecord, now))} on shift so far. Clock out when you finish.`
        : `You clocked in at ${formatTime(today?.clockIn ?? now)} and worked ${hoursText(today?.hoursWorked ?? 0)}. See you tomorrow.`

  return (
    <Card className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <p className="text-[13px] font-medium uppercase tracking-[0.6px] text-muted-foreground">{formatLongDate(now)}</p>
        <p className="tabular mt-1 text-[40px] font-bold leading-[48px] tracking-[-0.8px]" aria-label="Current time">
          {now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <h2 className="text-base font-semibold">{headline}</h2>
          {today && <AttendanceBadge status={today.status} />}
        </div>
        <p className="mt-1 max-w-xl text-sm text-muted-foreground">{detail}</p>
      </div>
      <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:flex-col">
        <Button size="lg" variant={state === 'in' ? 'outline' : 'primary'} className="min-w-[180px]" disabled={state !== 'out'} loading={start.isPending} onClick={() => start.mutate()}><LogIn /> Clock in</Button>
        <Button size="lg" variant={state === 'in' ? 'primary' : 'outline'} className="min-w-[180px]" disabled={state !== 'in'} loading={stop.isPending} onClick={() => stop.mutate()}><LogOut /> Clock out</Button>
      </div>
    </Card>
  )
}
