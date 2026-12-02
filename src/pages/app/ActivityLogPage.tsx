import { CircleX, FileDown, ListChecks, ShieldCheck, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ActivityDetailDialog } from '@/components/activity/ActivityDetailDialog'
import { ACTION_LABELS } from '@/components/activity/activityBits'
import { activityColumns, activitySearchText, activitySortValue, ACTIVITY_SORT_OPTIONS } from '@/components/activity/activityColumns'
import { DATE_PRESETS, dateFilterLabel, resolveDateFilter, type DateFilter, type DatePreset } from '@/components/expenses/expenseFilters'
import { DateRangeDialog } from '@/components/expenses/ExpenseFiltersMenu'
import { FilterSubmenu } from '@/components/expenses/FilterSubmenu'
import { DataTable, EmptyState, ListToolbar, PageHeader, StatCard, StatGrid, TablePagination, type FilterChip } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { useActivity, useActivitySummary } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useListState } from '@/hooks/useListState'
import { recordActivity } from '@/services'
import type { ActivityAction, ActivityLogEntry, ActivityStatus, SortDirection } from '@/types'
import { downloadTextFile, toCsv } from '@/utils/csv'
import { dayKey } from '@/utils/date'
import { formatDateTime, plural } from '@/utils/format'

interface Filters {
  action: ActivityAction | null
  status: ActivityStatus | null
  userId: string | null
  date: DateFilter
}
const NO_FILTERS: Filters = { action: null, status: null, userId: null, date: { preset: 'all' } }

export default function ActivityLogPage() {
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [viewing, setViewing] = useState<ActivityLogEntry | null>(null)
  const [rangeOpen, setRangeOpen] = useState(false)

  const summary = useActivitySummary()
  const everyone = useActivity()
  const query = useMemo(() => ({ range: resolveDateFilter(filters.date), status: filters.status ?? undefined, action: filters.action ?? undefined }), [filters])
  const activity = useActivity(query)
  const rows = useMemo(() => (filters.userId ? (activity.data ?? []).filter((a) => a.userId === filters.userId) : activity.data), [activity.data, filters.userId])
  const list = useListState({ rows, searchText: activitySearchText, sortValue: activitySortValue })
  const columns = useMemo(() => activityColumns(setViewing), [])

  const users = useMemo(() => Array.from(new Map((everyone.data ?? []).map((a) => [a.userId, a.userName])), ([value, label]) => ({ value, label })), [everyone.data])
  const update = (patch: Partial<Filters>) => { setFilters({ ...filters, ...patch }); list.setPage(1) }

  const chips: FilterChip[] = []
  if (filters.action) chips.push({ id: 'action', label: ACTION_LABELS[filters.action], onRemove: () => update({ action: null }) })
  if (filters.status) chips.push({ id: 'status', label: filters.status === 'success' ? 'Success' : 'Failed', onRemove: () => update({ status: null }) })
  if (filters.userId) chips.push({ id: 'user', label: users.find((u) => u.value === filters.userId)?.label ?? 'User', onRemove: () => update({ userId: null }) })
  if (filters.date.preset !== 'all') chips.push({ id: 'date', label: dateFilterLabel(filters.date), onRemove: () => update({ date: { preset: 'all' } }) })

  const exportCsv = useAppMutation(
    async () => {
      const csv = toCsv(
        ['User', 'Email', 'Action', 'Time', 'Status', 'Resource', 'Resource ID', 'Details'],
        list.filtered.map((a) => [a.userName, a.userEmail, ACTION_LABELS[a.action], formatDateTime(a.createdAt), a.status === 'success' ? 'Success' : 'Failed', a.resourceType, a.resourceId ?? '', a.summary ?? '']),
      )
      downloadTextFile(`activity-log-${dayKey(new Date())}.csv`, csv)
      await recordActivity({ action: 'EXPORT', resourceType: 'Settings', summary: `Exported ${plural(list.filtered.length, 'Activity Log entry', 'Activity Log entries')} to CSV` })
      return list.filtered.length
    },
    { success: (count) => ({ title: 'Activity Log exported', detail: `${plural(count, 'entry', 'entries')} saved as a CSV file.` }), errorTitle: 'Export failed' },
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Log"
        subtitle="A record of every change, sale and sign-in across your business."
        actions={<Button variant="outline" disabled={list.total === 0} loading={exportCsv.isPending} onClick={() => exportCsv.mutate()}><FileDown /> Export</Button>}
      />
      <StatGrid columns={3}>
        <StatCard label="Entries" icon={ListChecks} loading={summary.isLoading} value={summary.data?.entries ?? 0} />
        <StatCard label="Failed" icon={CircleX} loading={summary.isLoading} value={summary.data?.failed ?? 0} />
        <StatCard label="Active users" icon={Users} loading={summary.isLoading} value={summary.data?.activeUsers ?? 0} />
      </StatGrid>
      <ListToolbar
        search={list.search}
        onSearchChange={list.setSearch}
        searchPlaceholder="Search user, action or resource ID"
        filterCount={chips.length}
        filterMenu={
          <>
            <FilterSubmenu label="Action" current={filters.action ? ACTION_LABELS[filters.action] : undefined} options={(Object.keys(ACTION_LABELS) as ActivityAction[]).map((a) => ({ value: a, label: ACTION_LABELS[a] }))} value={filters.action} onChange={(value) => update({ action: value as ActivityAction | null })} />
            <FilterSubmenu label="Status" current={filters.status ? (filters.status === 'success' ? 'Success' : 'Failed') : undefined} options={[{ value: 'success', label: 'Success' }, { value: 'failed', label: 'Failed' }]} value={filters.status} onChange={(value) => update({ status: value as ActivityStatus | null })} />
            <FilterSubmenu label="User" current={users.find((u) => u.value === filters.userId)?.label} options={users} value={filters.userId} onChange={(value) => update({ userId: value })} />
            <FilterSubmenu
              label="Date"
              current={filters.date.preset === 'all' ? 'All time' : dateFilterLabel(filters.date)}
              options={DATE_PRESETS}
              value={filters.date.preset}
              onChange={(value) => update({ date: { preset: (value as DatePreset | null) ?? 'all' } })}
              footer={<><DropdownMenuSeparator /><DropdownMenuItem onSelect={() => setRangeOpen(true)}>Custom range…</DropdownMenuItem></>}
            />
          </>
        }
        sortOptions={ACTIVITY_SORT_OPTIONS}
        sortValue={list.sort ? `${list.sort.key}:${list.sort.direction}` : 'time:desc'}
        onSortChange={(value) => { const [key, direction] = value.split(':'); list.setSort({ key, direction: direction as SortDirection }) }}
        sortLabel={list.sort ? undefined : 'Sort'}
        chips={chips}
        resultSummary={chips.length > 0 && !activity.isLoading ? plural(list.total, 'entry', 'entries') : undefined}
        onClearAll={() => update(NO_FILTERS)}
      />
      <DataTable
        columns={columns}
        rows={list.pageRows}
        rowKey={(row) => row.id}
        sort={list.sort}
        onSortToggle={list.toggleSort}
        loading={activity.isLoading}
        error={activity.error}
        onRetry={() => void activity.refetch()}
        minWidth={980}
        empty={
          <EmptyState
            icon={ShieldCheck}
            title="No entries match"
            description="Try a different search, or clear the filters to see the whole log."
            action={(chips.length > 0 || list.search) ? <Button variant="outline" onClick={() => { update(NO_FILTERS); list.setSearch('') }}>Clear search and filters</Button> : undefined}
          />
        }
      />
      {list.total > 0 && <TablePagination page={list.page} pageCount={list.pageCount} pageSize={list.pageSize} total={list.total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} />}
      <ActivityDetailDialog entry={viewing} onOpenChange={(next) => !next && setViewing(null)} />
      <DateRangeDialog open={rangeOpen} onOpenChange={setRangeOpen} value={filters.date} onApply={(date) => update({ date })} />
    </div>
  )
}
