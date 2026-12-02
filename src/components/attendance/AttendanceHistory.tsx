import { CalendarClock } from 'lucide-react'
import { DataTable, EmptyState, TablePagination, type DataTableColumn } from '@/components/shared'
import { useListState } from '@/hooks/useListState'
import type { AttendanceRecord } from '@/types'
import { formatDate, formatTime } from '@/utils/format'
import { AttendanceBadge, hoursText } from './attendanceBits'

const dash = <span className="text-muted-foreground">—</span>

const COLUMNS: DataTableColumn<AttendanceRecord>[] = [
  { key: 'date', header: 'Date', sortable: true, cell: (row) => <span className="whitespace-nowrap font-medium">{formatDate(`${row.date}T12:00:00`)}</span> },
  { key: 'clockIn', header: 'Clock in', cell: (row) => (row.clockIn ? <span className="tabular">{formatTime(row.clockIn)}</span> : dash) },
  { key: 'clockOut', header: 'Clock out', cell: (row) => (row.clockOut ? <span className="tabular">{formatTime(row.clockOut)}</span> : dash) },
  { key: 'hours', header: 'Hours', sortable: true, cell: (row) => (row.clockOut ? <span className="tabular">{hoursText(row.hoursWorked)}</span> : row.clockIn ? <span className="text-muted-foreground">On shift</span> : dash) },
  { key: 'status', header: 'Status', sortable: true, cell: (row) => <AttendanceBadge status={row.status} /> },
]

export interface AttendanceHistoryProps {
  records: AttendanceRecord[] | undefined
  loading: boolean
  error: unknown
  onRetry: () => void
}

export function AttendanceHistory({ records, loading, error, onRetry }: AttendanceHistoryProps) {
  const list = useListState({
    rows: records,
    sortValue: (row, key) => (key === 'hours' ? row.hoursWorked : key === 'status' ? row.status : row.date),
    initialSort: { key: 'date', direction: 'desc' },
  })
  return (
    <section className="space-y-4" aria-labelledby="attendance-history">
      <h2 id="attendance-history" className="text-lg font-semibold">History</h2>
      <DataTable
        columns={COLUMNS}
        rows={list.pageRows}
        rowKey={(row) => row.id}
        sort={list.sort}
        onSortToggle={list.toggleSort}
        loading={loading}
        error={error}
        onRetry={onRetry}
        minWidth={560}
        empty={<EmptyState icon={CalendarClock} title="No attendance recorded yet" description="Your first clock-in will appear here, with the time you started and finished." />}
      />
      {list.total > 0 && <TablePagination page={list.page} pageCount={list.pageCount} pageSize={list.pageSize} total={list.total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} />}
    </section>
  )
}
