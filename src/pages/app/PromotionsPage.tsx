import { Archive, ArchiveRestore, CalendarClock, CirclePause, CirclePlay, Pencil, Percent, Plus, Tag, Tags, Trash2, Zap } from 'lucide-react'
import { useMemo, useState } from 'react'
import { PromotionFormPanel } from '@/components/promotions/PromotionFormPanel'
import { PromotionStatusPill, STATUS_LABELS, promotionDates, promotionStatus, promotionValue, type PromotionStatus } from '@/components/promotions/promotionStatus'
import { ConfirmDialog, CountTabs, DataTable, EmptyState, ListToolbar, PageHeader, StatCard, StatGrid, TablePagination, type DataTableColumn, type RowAction } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownMenuCheckboxItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { usePromotions } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useListState } from '@/hooks/useListState'
import { archivePromotion, deletePromotion, restorePromotion, updatePromotion } from '@/services'
import type { Promotion, PromotionType } from '@/types'
import { plural } from '@/utils/format'

type TabKey = 'active' | 'archived'
const TYPE_LABELS: Record<PromotionType, string> = { percent: 'Percentage', amount: 'Fixed amount' }
const FILTER_STATUSES: PromotionStatus[] = ['live', 'scheduled', 'paused', 'ended']
const SORTS = [{ value: 'newest', label: 'Newest first' }, { value: 'name:asc', label: 'Name, A to Z' }, { value: 'value:desc', label: 'Value, high to low' }, { value: 'dates:asc', label: 'Ending soonest' }]

const COLUMNS: DataTableColumn<Promotion>[] = [
  { key: 'name', header: 'Promotion', sortable: true, cell: (p) => (
    <div className="min-w-[160px]">
      <p className="truncate text-[15px] font-medium">{p.name}</p>
      <p className="text-[13px] text-muted-foreground">{p.code ? `Code ${p.code}` : 'No code'}</p>
    </div>
  ) },
  { key: 'type', header: 'Type', sortable: true, cell: (p) => <Badge variant={p.type === 'percent' ? 'primary' : 'outline'} className="px-2.5 py-1">{TYPE_LABELS[p.type]}</Badge> },
  { key: 'value', header: 'Value', sortable: true, cell: (p) => <span className="tabular whitespace-nowrap font-semibold">{promotionValue(p)}</span> },
  { key: 'applies', header: 'Applies to', hideBelow: 'md', cell: () => <span className="whitespace-nowrap text-muted-foreground">Whole sale</span> },
  { key: 'dates', header: 'Dates', sortable: true, cell: (p) => <span className="whitespace-nowrap">{promotionDates(p)}</span> },
  { key: 'status', header: 'Status', sortable: true, cell: (p) => <PromotionStatusPill status={promotionStatus(p)} /> },
]

const sortValue = (p: Promotion, key: string) => (key === 'name' ? p.name : key === 'type' ? p.type : key === 'value' ? p.value : key === 'dates' ? (p.endsAt ?? '9999') : promotionStatus(p))

export default function PromotionsPage() {
  const promotions = usePromotions()
  const [tab, setTab] = useState<TabKey>('active')
  const [type, setType] = useState<PromotionType | null>(null)
  const [status, setStatus] = useState<PromotionStatus | null>(null)
  const [form, setForm] = useState<{ open: boolean; promotion: Promotion | null }>({ open: false, promotion: null })
  const [pending, setPending] = useState<{ kind: 'archive' | 'delete'; promotion: Promotion } | null>(null)

  const all = useMemo(() => promotions.data ?? [], [promotions.data])
  const current = all.filter((p) => !p.archived)
  const count = (s: PromotionStatus) => current.filter((p) => promotionStatus(p) === s).length
  const rows = useMemo(() => all.filter((p) => p.archived === (tab === 'archived') && (!type || p.type === type) && (!status || tab === 'archived' || promotionStatus(p) === status)), [all, tab, type, status])
  const list = useListState({ rows, searchText: (p) => `${p.name} ${p.code ?? ''}`, sortValue })

  const close = () => setPending(null)
  const archive = useAppMutation(archivePromotion, { success: (p) => ({ title: 'Promotion archived', detail: `${p.name} can no longer be used at checkout.` }), errorTitle: 'Promotion not archived', onSuccess: close })
  const restore = useAppMutation(restorePromotion, { success: (p) => ({ title: 'Promotion restored', detail: `${p.name} is back in your active list.` }), errorTitle: 'Promotion not restored' })
  const remove = useAppMutation((p: Promotion) => deletePromotion(p.id), { success: (_, p) => ({ title: 'Promotion deleted', detail: `${p.name} has been removed for good.` }), errorTitle: 'Promotion not deleted', onSuccess: close })
  const toggle = useAppMutation((p: Promotion) => updatePromotion(p.id, { active: !p.active }), { success: (p) => ({ title: p.active ? 'Promotion resumed' : 'Promotion paused', detail: p.active ? `${p.name} is available at checkout again.` : `${p.name} is hidden from checkout until you resume it.` }), errorTitle: 'Promotion not changed' })

  const rowActions = (p: Promotion): RowAction[] => [
    { label: 'Edit promotion', icon: Pencil, onSelect: () => setForm({ open: true, promotion: p }) },
    ...(p.archived ? [] : [{ label: p.active ? 'Pause' : 'Resume', icon: p.active ? CirclePause : CirclePlay, onSelect: () => toggle.mutate(p) }]),
    p.archived ? { label: 'Restore', icon: ArchiveRestore, onSelect: () => restore.mutate(p.id) } : { label: 'Archive', icon: Archive, onSelect: () => setPending({ kind: 'archive', promotion: p }) },
    { label: 'Delete', icon: Trash2, destructive: true, onSelect: () => setPending({ kind: 'delete', promotion: p }) },
  ]
  const chips = [
    type && { id: 'type', label: TYPE_LABELS[type], onRemove: () => setType(null) },
    status && tab === 'active' && { id: 'status', label: STATUS_LABELS[status], onRemove: () => setStatus(null) },
  ].filter((chip): chip is { id: string; label: string; onRemove: () => void } => Boolean(chip))
  const narrowed = chips.length > 0 || list.search.trim() !== ''
  const clear = () => { setType(null); setStatus(null) }
  const keepOpen = (event: Event) => event.preventDefault()
  const addButton = <Button onClick={() => setForm({ open: true, promotion: null })}><Plus /> Add Promotion</Button>

  return (
    <div className="space-y-6">
      <PageHeader title="Promotions" help="Discounts your team can apply to a sale. Only promotions that are live show up at checkout." subtitle="Offers that take money off at checkout" actions={addButton} />
      <StatGrid>
        <StatCard label="Live now" icon={Zap} variant="highlight" loading={promotions.isLoading} value={count('live')} caption="Ready to use at checkout" />
        <StatCard label="Scheduled" icon={CalendarClock} loading={promotions.isLoading} value={count('scheduled')} caption="Start on a later date" />
        <StatCard label="Paused or ended" icon={CirclePause} loading={promotions.isLoading} value={count('paused') + count('ended')} caption="Not offered right now" />
        <StatCard label="All promotions" icon={Tags} loading={promotions.isLoading} value={current.length} caption={`${all.length - current.length} archived`} />
      </StatGrid>
      <CountTabs<TabKey> value={tab} onValueChange={(next) => { setTab(next); list.setPage(1) }} tabs={[{ value: 'active', label: 'Active', count: current.length }, { value: 'archived', label: 'Archived', count: all.length - current.length }]} />
      <ListToolbar
        search={list.search}
        onSearchChange={list.setSearch}
        searchPlaceholder="Search name or code"
        filterCount={chips.length}
        filterMenu={
          <>
            <DropdownMenuLabel>Type</DropdownMenuLabel>
            {(Object.keys(TYPE_LABELS) as PromotionType[]).map((t) => <DropdownMenuCheckboxItem key={t} checked={type === t} onSelect={keepOpen} onCheckedChange={(on) => setType(on ? t : null)}>{TYPE_LABELS[t]}</DropdownMenuCheckboxItem>)}
            {tab === 'active' && <DropdownMenuSeparator />}
            {tab === 'active' && <DropdownMenuLabel>Status</DropdownMenuLabel>}
            {tab === 'active' && FILTER_STATUSES.map((s) => <DropdownMenuCheckboxItem key={s} checked={status === s} onSelect={keepOpen} onCheckedChange={(on) => setStatus(on ? s : null)}>{STATUS_LABELS[s]}</DropdownMenuCheckboxItem>)}
          </>
        }
        sortOptions={SORTS}
        sortValue={list.sort ? `${list.sort.key}:${list.sort.direction}` : 'newest'}
        sortLabel={list.sort ? undefined : 'Sort'}
        onSortChange={(value) => { const [key, direction] = value.split(':'); list.setSort(value === 'newest' ? null : { key, direction: direction === 'desc' ? 'desc' : 'asc' }) }}
        chips={chips}
        resultSummary={narrowed ? `${plural(list.total, 'promotion')}` : undefined}
        onClearAll={clear}
      />
      <DataTable
        columns={COLUMNS}
        rows={list.pageRows}
        rowKey={(p) => p.id}
        sort={list.sort}
        onSortToggle={list.toggleSort}
        rowActions={rowActions}
        onRowClick={(p) => setForm({ open: true, promotion: p })}
        loading={promotions.isLoading}
        error={promotions.error}
        onRetry={() => void promotions.refetch()}
        minWidth={820}
        empty={
          narrowed ? <EmptyState icon={Tag} title="No promotions match" description="Try a different search, or clear the filters." action={<Button variant="outline" onClick={() => { clear(); list.setSearch('') }}>Clear search and filters</Button>} />
          : tab === 'archived' ? <EmptyState icon={Archive} title="Nothing archived" description="Promotions you retire move here. You can restore them whenever you like." />
          : <EmptyState icon={Percent} title="No promotions yet" description="Set up a discount, such as 10% off or ₦1,500 off, and your team can apply it at checkout." action={addButton} />
        }
      />
      <TablePagination page={list.page} pageCount={list.pageCount} pageSize={list.pageSize} total={list.total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} />

      <PromotionFormPanel open={form.open} onOpenChange={(open) => setForm((c) => ({ ...c, open }))} promotion={form.promotion} />
      <ConfirmDialog
        open={Boolean(pending)}
        onOpenChange={(open) => !open && close()}
        title={pending ? `${pending.kind === 'archive' ? 'Archive' : 'Delete'} ${pending.promotion.name}?` : ''}
        description={pending?.kind === 'archive' ? 'It will stop showing at checkout. Past sales keep the discount, and you can restore it any time.' : 'This removes the promotion for good. Past sales keep the discount they were given.'}
        confirmLabel={pending?.kind === 'archive' ? 'Archive promotion' : 'Delete promotion'}
        destructive
        loading={archive.isPending || remove.isPending}
        onConfirm={() => pending && (pending.kind === 'archive' ? archive.mutate(pending.promotion.id) : remove.mutate(pending.promotion))}
      />
    </div>
  )
}
