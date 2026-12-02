import { Plus, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import {
  ConfirmDialog, CountTabs, DataTable, EmptyState, ListToolbar, MoneyText, PageHeader, StatCard, StatGrid, TablePagination,
  type DataTableColumn, type RowAction, type StatCardProps,
} from '@/components/shared'
import { Button } from '@/components/ui/button'
import { DropdownMenuCheckboxItem, DropdownMenuLabel } from '@/components/ui/dropdown-menu'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useListState } from '@/hooks/useListState'
import { deleteToolRecord, setToolRecordStatus } from '@/services'
import type { ToolRecord, ToolRecordStatus } from '@/types'
import { formatDate, formatTime, plural } from '@/utils/format'
import type { CatalogueOption } from './catalogue'
import { RecordForm, type RecordFormConfig } from './RecordForm'
import { STATUS_META, StatusBadge } from './recordStatus'
import { useToolRecords } from './useToolRecords'

export interface RecordHelpers {
  edit: (record: ToolRecord) => void
  remove: (record: ToolRecord) => void
  setStatus: (record: ToolRecord, status: ToolRecordStatus) => void
}

export interface RecordToolPageProps {
  form: RecordFormConfig
  title: string
  subtitle: string
  help: string
  icon: LucideIcon
  /** Statuses this tool uses, in filter order. The ones in `open` count as still in progress. */
  statuses: ToolRecordStatus[]
  open: ToolRecordStatus[]
  parties: { id: string; name: string }[]
  options: CatalogueOption[]
  stats: (records: ToolRecord[]) => StatCardProps[]
  rowActions: (record: ToolRecord, helpers: RecordHelpers) => RowAction[]
  /** Hide the money column (stock transfers). */
  hideTotal?: boolean
  totalHeader?: string
  emptyDescription: string
  /** Extra header buttons, placed before the primary one. */
  headerActions?: ReactNode
  /** Rows that may not be opened for editing (incoming transfers). */
  canEdit?: (record: ToolRecord) => boolean
  /** Replaces the whole list when the tool cannot be used yet. */
  blocked?: ReactNode
}

const SORTS = [{ value: 'created', label: 'Newest' }, { value: 'date', label: 'By date' }, { value: 'total', label: 'Highest value' }, { value: 'party', label: 'Name A to Z' }]
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** The list page shared by Purchase Orders, Quotes, Bookings and Stock Transfers. */
export function RecordToolPage(props: RecordToolPageProps) {
  const { form, statuses, open: openStatuses, parties, options } = props
  const location = useLocation()
  const preset = (location.state as { partyId?: string } | null)?.partyId
  const { data, isLoading, error, refetch } = useToolRecords(form.kind)
  const [tab, setTab] = useState<'open' | 'closed'>('open')
  const [statusFilter, setStatusFilter] = useState<ToolRecordStatus[]>([])
  const [editor, setEditor] = useState<{ open: boolean; record: ToolRecord | null }>({ open: false, record: null })
  const [removing, setRemoving] = useState<ToolRecord | null>(null)
  useEffect(() => { if (preset) setEditor({ open: true, record: null }) }, [preset])

  const records = useMemo(() => data ?? [], [data])
  const isOpen = (r: ToolRecord) => openStatuses.includes(r.status)
  const shown = useMemo(
    () => records.filter((r) => openStatuses.includes(r.status) === (tab === 'open')).filter((r) => statusFilter.length === 0 || statusFilter.includes(r.status)),
    [records, tab, statusFilter, openStatuses],
  )
  const list = useListState<ToolRecord>({
    rows: shown,
    searchText: (r) => `${r.number} ${r.partyName} ${r.lines.map((l) => l.name).join(' ')}`,
    sortValue: (r, key) => (key === 'party' ? r.partyName : key === 'total' ? r.total : key === 'date' ? r.date : key === 'number' ? r.number : key === 'status' ? r.status : r.createdAt),
    initialSort: { key: 'created', direction: 'desc' },
  })

  const status = useAppMutation((input: { record: ToolRecord; status: ToolRecordStatus }) => setToolRecordStatus(input.record.id, input.status), {
    success: (saved) => ({ title: `${capital(form.noun)} ${STATUS_META[saved.status].label.toLowerCase()}`, detail: `${saved.number} for ${saved.partyName}.` }),
    errorTitle: 'Status not changed',
  })
  const remove = useAppMutation((record: ToolRecord) => deleteToolRecord(record.id), {
    success: (_, record) => ({ title: `${capital(form.noun)} deleted`, detail: `${record.number} has been removed.` }),
    errorTitle: 'Could not delete',
    onSuccess: () => setRemoving(null),
  })
  const helpers: RecordHelpers = { edit: (record) => setEditor({ open: true, record }), remove: setRemoving, setStatus: (record, next) => status.mutate({ record, status: next }) }

  const columns: DataTableColumn<ToolRecord>[] = [
    { key: 'number', header: 'Number', sortable: true, cell: (r) => <div><p className="tabular font-semibold">{r.number}</p><p className="text-[13px] text-muted-foreground">Added {formatDate(r.createdAt)}</p></div> },
    { key: 'party', header: form.partyLabel, sortable: true, cell: (r) => <span className="font-medium">{r.partyName}</span> },
    { key: 'items', header: form.linesLabel, hideBelow: 'md', cell: (r) => <div className="max-w-[240px]"><p className="truncate">{r.lines[0]?.name}{r.lines.length > 1 ? ` +${r.lines.length - 1} more` : ''}</p><p className="tabular text-[13px] text-muted-foreground">{plural(r.lines.reduce((sum, l) => sum + l.quantity, 0), 'unit')}</p></div> },
    { key: 'date', header: form.dateLabel, sortable: true, hideBelow: 'sm', cell: (r) => <div><p>{formatDate(r.date)}</p>{form.dateType === 'datetime-local' && <p className="text-[13px] text-muted-foreground">{formatTime(r.date)}</p>}</div> },
    { key: 'status', header: 'Status', sortable: true, cell: (r) => <StatusBadge status={r.status} /> },
    ...(props.hideTotal ? [] : [{ key: 'total', header: props.totalHeader ?? 'Total', sortable: true, align: 'right' as const, cell: (r: ToolRecord) => <MoneyText value={r.total} className="font-semibold" /> }]),
  ]
  const addButton = <Button onClick={() => setEditor({ open: true, record: null })}><Plus /> New {form.noun}</Button>
  const filtering = Boolean(list.search) || statusFilter.length > 0

  return (
    <div className="space-y-5">
      <PageHeader title={props.title} help={props.help} subtitle={props.subtitle} actions={props.blocked ? props.headerActions : <>{props.headerActions}{addButton}</>} />
      {props.blocked ?? (
        <>
          <StatGrid columns={3}>{props.stats(records).map((stat) => <StatCard key={stat.label} loading={isLoading} {...stat} />)}</StatGrid>
          <CountTabs value={tab} onValueChange={(next) => { setTab(next); setStatusFilter([]) }} tabs={[{ value: 'open', label: 'Open', count: records.filter(isOpen).length }, { value: 'closed', label: 'Closed', count: records.filter((r) => !isOpen(r)).length }]} />
          <ListToolbar
            search={list.search}
            onSearchChange={list.setSearch}
            searchPlaceholder={`Search ${props.title.toLowerCase()} by number, name or item`}
            filterCount={statusFilter.length}
            filterMenu={
              <>
                <DropdownMenuLabel>Status</DropdownMenuLabel>
                {statuses.filter((s) => openStatuses.includes(s) === (tab === 'open')).map((s) => (
                  <DropdownMenuCheckboxItem key={s} checked={statusFilter.includes(s)} onSelect={(e) => e.preventDefault()} onCheckedChange={(on) => setStatusFilter((current) => (on ? [...current, s] : current.filter((x) => x !== s)))}>{STATUS_META[s].label}</DropdownMenuCheckboxItem>
                ))}
              </>
            }
            chips={statusFilter.map((s) => ({ id: s, label: `Status: ${STATUS_META[s].label}`, onRemove: () => setStatusFilter((current) => current.filter((x) => x !== s)) }))}
            resultSummary={statusFilter.length ? plural(list.total, 'result') : undefined}
            onClearAll={() => setStatusFilter([])}
            sortOptions={SORTS}
            sortValue={list.sort?.key ?? 'created'}
            sortLabel={list.sort?.key === 'created' || !list.sort ? 'Newest' : undefined}
            onSortChange={(key) => list.setSort({ key, direction: key === 'party' || key === 'date' ? 'asc' : 'desc' })}
          />
          <DataTable
            columns={columns}
            rows={list.pageRows}
            rowKey={(r) => r.id}
            sort={list.sort}
            onSortToggle={list.toggleSort}
            rowActions={(r) => props.rowActions(r, helpers)}
            onRowClick={(r) => (isOpen(r) && (props.canEdit?.(r) ?? true) ? helpers.edit(r) : undefined)}
            loading={isLoading}
            error={error}
            onRetry={() => void refetch()}
            minWidth={props.hideTotal ? 560 : 660}
            empty={
              <EmptyState
                icon={props.icon}
                title={filtering ? 'Nothing matches that' : tab === 'open' ? `No open ${props.title.toLowerCase()}` : `No closed ${props.title.toLowerCase()} yet`}
                description={filtering ? 'Try a different search or clear the filters.' : props.emptyDescription}
                action={!filtering && tab === 'open' ? addButton : undefined}
              />
            }
          />
          {list.total > 0 && <TablePagination page={list.page} pageCount={list.pageCount} pageSize={list.pageSize} total={list.total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} />}
        </>
      )}
      <RecordForm config={form} open={editor.open} onOpenChange={(next) => setEditor((e) => ({ ...e, open: next }))} record={editor.record} parties={parties} options={options} defaultPartyId={preset} />
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(next) => { if (!next) setRemoving(null) }}
        title={`Delete ${removing?.number ?? ''}?`}
        description={`This removes the ${form.noun} for ${removing?.partyName ?? ''} for good. Stock and sales are not changed.`}
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing)}
      />
    </div>
  )
}
