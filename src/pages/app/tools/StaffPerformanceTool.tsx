import { CalendarCheck, CircleDollarSign, Download, ShoppingBag, UsersRound } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Avatar, DataTable, EmptyState, ListToolbar, MoneyText, PageHeader, StatCard, StatGrid, type DataTableColumn } from '@/components/shared'
import { PeriodControl, usePeriod } from '@/components/tools/PeriodControl'
import { attendanceFor, rankStaff, type StaffSalesRow } from '@/components/tools/staffStats'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAttendance, useSales, useStaffList, useStoreSettings } from '@/hooks/queries'
import { useListState } from '@/hooks/useListState'
import { paths } from '@/navigation/paths'
import { recordActivity } from '@/services'
import { STAFF_ROLE_LABELS } from '@/types'
import { downloadTextFile, toCsv } from '@/utils/csv'
import { dayKey } from '@/utils/date'
import { formatNumber, formatPercent, plural } from '@/utils/format'
import { notify } from '@/utils/toast'

type Row = StaffSalesRow & { share: number; attendance: ReturnType<typeof attendanceFor> }

const SORTS = [{ value: 'value', label: 'Highest sales' }, { value: 'count', label: 'Most sales' }, { value: 'average', label: 'Highest average' }, { value: 'name', label: 'Name A to Z' }]

export default function StaffPerformanceTool() {
  const { period, setPeriod, range, text, name } = usePeriod('30d')
  const staff = useStaffList({ deactivated: false })
  const sales = useSales({ range, status: 'completed', allStores: true })
  const attendance = useAttendance()
  const store = useStoreSettings()
  const tracked = Boolean(store.data?.attendance.enabled)

  const rows = useMemo<Row[]>(() => {
    const from = dayKey(range.from)
    const to = dayKey(range.to)
    const records = (attendance.data ?? []).filter((r) => r.date >= from && r.date <= to)
    const ranked = rankStaff(staff.data ?? [], sales.data ?? [])
    const total = ranked.reduce((sum, r) => sum + r.value, 0)
    return ranked.map((r) => ({ ...r, share: total > 0 ? (r.value / total) * 100 : 0, attendance: attendanceFor(records, r.staff.id) }))
  }, [staff.data, sales.data, attendance.data, range])

  const list = useListState<Row>({
    rows,
    searchText: (r) => `${r.staff.fullName} ${r.staff.staffCode} ${r.staff.role}`,
    sortValue: (r, key) => (key === 'name' ? r.staff.fullName : key === 'count' ? r.count : key === 'average' ? r.average : key === 'days' ? r.attendance.days : r.value),
    initialSort: { key: 'value', direction: 'desc' },
    initialPageSize: 50,
  })
  const loading = staff.isLoading || sales.isLoading
  const totalValue = rows.reduce((sum, r) => sum + r.value, 0)
  const totalCount = rows.reduce((sum, r) => sum + r.count, 0)
  const days = rows.reduce((sum, r) => sum + r.attendance.days, 0)

  const exportCsv = () => {
    downloadTextFile(`staff-performance-${dayKey(range.from)}-to-${dayKey(range.to)}.csv`, toCsv(
      ['Staff', 'Staff ID', 'Role', 'Sales', 'Sales value (NGN)', 'Average sale (NGN)', 'Share of sales %', 'Days present', 'Late', 'Absent', 'Hours'],
      rows.map((r) => [r.staff.fullName, r.staff.staffCode, STAFF_ROLE_LABELS[r.staff.role], r.count, r.value, Math.round(r.average * 100) / 100, r.share.toFixed(1), r.attendance.days, r.attendance.late, r.attendance.absent, r.attendance.hours]),
    ))
    void recordActivity({ action: 'EXPORT', resourceType: 'Staff', summary: `Exported staff performance (${name})` })
    notify.success('Staff performance exported', `${plural(rows.length, 'staff member')} saved as a CSV file.`)
  }

  const columns: DataTableColumn<Row>[] = [
    { key: 'name', header: 'Staff Member', sortable: true, cell: (r) => <div className="flex items-center gap-3"><Avatar name={r.staff.fullName} /><div className="min-w-0"><p className="truncate font-semibold">{r.staff.fullName}</p><p className="text-[13px] text-muted-foreground">{STAFF_ROLE_LABELS[r.staff.role]} · {r.staff.staffCode}</p></div></div> },
    { key: 'count', header: 'Sales', sortable: true, align: 'right', cell: (r) => <span className="tabular">{formatNumber(r.count)}</span> },
    { key: 'value', header: 'Sales value', sortable: true, align: 'right', cell: (r) => <div><MoneyText value={r.value} className="font-semibold" /><p className="tabular text-[13px] text-muted-foreground">{formatPercent(r.share)} of sales</p></div> },
    { key: 'average', header: 'Avg. sale', sortable: true, align: 'right', hideBelow: 'sm', cell: (r) => <MoneyText value={r.average} /> },
    {
      key: 'days', header: 'Attendance', sortable: true, hideBelow: 'md',
      cell: (r) => r.attendance.days + r.attendance.absent === 0 ? <span className="text-muted-foreground">No records</span> : (
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="success">{plural(r.attendance.days, 'day')}</Badge>
          {r.attendance.late > 0 && <Badge variant="warning">{r.attendance.late} late</Badge>}
          {r.attendance.absent > 0 && <Badge variant="danger-soft">{r.attendance.absent} absent</Badge>}
          <span className="tabular text-[13px] text-muted-foreground">{r.attendance.hours}h</span>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Staff Performance"
        help="How each person is doing: what they sold, their average sale and how often they showed up, for the dates you choose."
        subtitle={<span className="tabular">{name} · {text}</span>}
        actions={<><PeriodControl value={period} onChange={setPeriod} /><Button variant="outline" onClick={exportCsv} disabled={rows.length === 0}><Download /> Export</Button></>}
      />
      <StatGrid>
        <StatCard label="Active staff" icon={UsersRound} loading={loading} value={rows.length} caption={`${rows.filter((r) => r.count > 0).length} made a sale`} />
        <StatCard label="Sales value" icon={CircleDollarSign} loading={loading} value={<MoneyText value={totalValue} />} caption={plural(totalCount, 'sale')} />
        <StatCard label="Avg. sale" icon={ShoppingBag} loading={loading} value={<MoneyText value={totalCount ? totalValue / totalCount : 0} />} caption="Across the whole team" />
        <StatCard label="Days attended" icon={CalendarCheck} loading={attendance.isLoading} value={formatNumber(days)} caption={tracked ? `${rows.reduce((sum, r) => sum + r.attendance.late, 0)} late arrivals` : <Link to={paths.settingsPage.attendance} className="text-primary hover:underline">Attendance is off for this store</Link>} />
      </StatGrid>
      <ListToolbar search={list.search} onSearchChange={list.setSearch} searchPlaceholder="Search staff by name or ID" sortOptions={SORTS} sortValue={list.sort?.key ?? 'value'} onSortChange={(key) => list.setSort({ key, direction: key === 'name' ? 'asc' : 'desc' })} />
      <DataTable
        columns={columns}
        rows={list.pageRows}
        rowKey={(r) => r.staff.id}
        sort={list.sort}
        onSortToggle={list.toggleSort}
        loading={loading}
        error={staff.error ?? sales.error}
        onRetry={() => { void staff.refetch(); void sales.refetch() }}
        minWidth={560}
        empty={<EmptyState icon={UsersRound} title={list.search ? 'No staff match that search' : 'No active staff yet'} description="Add your team in Staff and their numbers will build up here as they sell." action={<Button asChild><Link to={paths.staff}>Go to Staff</Link></Button>} />}
      />
    </div>
  )
}
