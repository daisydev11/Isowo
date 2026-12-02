import { CalendarCheck, CalendarX, Clock, Hourglass, Settings } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AttendanceCalendar } from '@/components/attendance/AttendanceCalendar'
import { AttendanceHistory } from '@/components/attendance/AttendanceHistory'
import { hoursText, liveHours } from '@/components/attendance/attendanceBits'
import { ClockCard } from '@/components/attendance/ClockCard'
import { CardSkeleton, ErrorState, PageHeader, StatCard, StatCardsSkeleton, StatGrid } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useMyAttendance, useMyAttendanceSummary, useStoreSettings } from '@/hooks/queries'
import { useSession } from '@/hooks/useAuth'
import { paths } from '@/navigation/paths'
import { dayKey } from '@/utils/date'

export default function MyAttendancePage() {
  const { staff } = useSession()
  const summary = useMyAttendanceSummary()
  const records = useMyAttendance()
  const settings = useStoreSettings()
  const canManage = staff?.role === 'owner' || staff?.role === 'manager'
  const header = <PageHeader title="My Attendance" subtitle="Clock in, clock out and see your record" />

  if (summary.isLoading) return <div className="space-y-6">{header}<CardSkeleton lines={3} /><StatCardsSkeleton /></div>
  if (summary.error || !summary.data) return <div className="space-y-6">{header}<Card><ErrorState onRetry={() => void summary.refetch()} /></Card></div>

  if (!summary.data.enabled) {
    return (
      <div className="space-y-6">
        {header}
        <Card className="px-6 py-14 text-center">
          <h2 className="text-base font-semibold">Attendance isn't tracked at this store</h2>
          <p className="mx-auto mt-1.5 max-w-xl text-[15px] text-muted-foreground">
            {canManage
              ? 'There is nothing to clock in to or look back on yet. Switch attendance on in Settings and this page starts recording shifts.'
              : 'There is nothing to clock in to or look back on yet. When your manager switches attendance on, your shifts will show up here.'}
          </p>
          {canManage && <Button variant="outline" className="mt-5" asChild><Link to={paths.settingsPage.attendance}><Settings /> Attendance settings</Link></Button>}
        </Card>
      </div>
    )
  }

  const month = dayKey(new Date()).slice(0, 7)
  const thisMonth = (records.data ?? []).filter((r) => r.date.startsWith(month))
  const daysPresent = thisMonth.filter((r) => r.status !== 'absent').length
  // The summary counts finished shifts; add the open one so the card moves during the day.
  const openShift = summary.data.today && !summary.data.today.clockOut ? liveHours(summary.data.today, new Date()) : 0

  return (
    <div className="space-y-6">
      {header}
      <ClockCard today={summary.data.today} openingTime={settings.data?.attendance.openingTime} lateAfterMinutes={settings.data?.attendance.lateAfterMinutes} />
      <StatGrid columns={4}>
        <StatCard label="Days present" icon={CalendarCheck} loading={records.isLoading} value={daysPresent} caption="This month" />
        <StatCard label="Hours worked" icon={Hourglass} value={hoursText(summary.data.hoursThisMonth + openShift)} caption="This month" />
        <StatCard label="Late arrivals" icon={Clock} value={summary.data.lateArrivals} caption="This month" variant={summary.data.lateArrivals > 0 ? 'warning' : 'default'} />
        <StatCard label="Absences" icon={CalendarX} value={summary.data.absences} caption="This month" />
      </StatGrid>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)] xl:items-start">
        <AttendanceCalendar records={records.data ?? []} />
        <AttendanceHistory records={records.data} loading={records.isLoading} error={records.error} onRetry={() => void records.refetch()} />
      </div>
    </div>
  )
}
