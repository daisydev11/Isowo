import { Archive, ArchiveRestore, FileText, Handshake, Pencil, Plus, Trash2, Truck, Wrench } from 'lucide-react'
import { useMemo, useState } from 'react'
import { BulkOperationsDialog } from '@/components/customers/BulkOperationsDialog'
import { PartnerForm } from '@/components/partners/PartnerForm'
import { KIND_LABELS, partnerBulkSpec, partnerColumns, partnerSearchText, partnerSortOptions, partnerSortValue } from '@/components/partners/partnerColumns'
import { ConfirmDialog, CountTabs, DataTable, EmptyState, ListToolbar, PageHeader, StatCard, StatGrid, TablePagination, type FilterChip, type RowAction } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { DropdownMenuCheckboxItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { usePartners } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useListState } from '@/hooks/useListState'
import { archivePartner, deletePartner, restorePartner } from '@/services'
import type { Partner, PartnerKind } from '@/types'
import { plural } from '@/utils/format'

type Tab = 'active' | 'archived'
const KINDS: PartnerKind[] = ['supplier', 'vendor']

export default function PartnersPage() {
  const [tab, setTab] = useState<Tab>('active')
  const [kinds, setKinds] = useState<PartnerKind[]>([])
  const [noContact, setNoContact] = useState(false)
  const [sortChoice, setSortChoice] = useState('default')
  const [form, setForm] = useState<{ open: boolean; partner: Partner | null }>({ open: false, partner: null })
  const [bulkOpen, setBulkOpen] = useState(false)
  const [confirm, setConfirm] = useState<{ kind: 'archive' | 'delete'; partner: Partner } | null>(null)

  // One read feeds the stats, both tabs and their counts.
  const partners = usePartners()
  const all = partners.data
  const active = useMemo(() => (all ?? []).filter((p) => !p.archived), [all])
  const archivedCount = (all?.length ?? 0) - active.length
  const filteredRows = useMemo(
    () => (all ?? []).filter((p) => p.archived === (tab === 'archived') && (kinds.length === 0 || kinds.includes(p.kind)) && (!noContact || (!p.phone && !p.email))),
    [all, tab, kinds, noContact],
  )
  const list = useListState({ rows: filteredRows, searchText: partnerSearchText, sortValue: partnerSortValue })

  const closeConfirm = () => setConfirm(null)
  const archive = useAppMutation(archivePartner, { errorTitle: 'Partner not archived', success: (p) => ({ title: 'Partner archived', detail: `${p.name} moved to the Archived tab.` }), onSuccess: closeConfirm })
  const restore = useAppMutation(restorePartner, { errorTitle: 'Partner not restored', success: (p) => ({ title: 'Partner restored', detail: `${p.name} is back in your active list.` }) })
  const remove = useAppMutation((partner: Partner) => deletePartner(partner.id), {
    errorTitle: 'Partner not deleted',
    success: (_, partner) => ({ title: 'Partner deleted', detail: `${partner.name} was removed for good.` }),
    onSuccess: closeConfirm,
  })

  const toggleKind = (kind: PartnerKind) => setKinds(kinds.includes(kind) ? kinds.filter((k) => k !== kind) : [...kinds, kind])
  const clearFilters = () => { setKinds([]); setNoContact(false) }
  const chips: FilterChip[] = [
    ...kinds.map((kind) => ({ id: kind, label: `Type: ${KIND_LABELS[kind]}`, onRemove: () => toggleKind(kind) })),
    ...(noContact ? [{ id: 'no-contact', label: 'No phone or email', onRemove: () => setNoContact(false) }] : []),
  ]
  const keepOpen = (event: Event) => event.preventDefault()
  const filterMenu = (
    <>
      <DropdownMenuLabel>Type</DropdownMenuLabel>
      {KINDS.map((kind) => <DropdownMenuCheckboxItem key={kind} onSelect={keepOpen} checked={kinds.includes(kind)} onCheckedChange={() => toggleKind(kind)}>{KIND_LABELS[kind]}</DropdownMenuCheckboxItem>)}
      <DropdownMenuSeparator />
      <DropdownMenuLabel>Details</DropdownMenuLabel>
      <DropdownMenuCheckboxItem onSelect={keepOpen} checked={noContact} onCheckedChange={(on) => setNoContact(Boolean(on))}>No phone or email</DropdownMenuCheckboxItem>
    </>
  )

  const changeSort = (value: string) => {
    setSortChoice(value)
    const [key, direction] = value.split(':')
    list.setSort(direction === 'asc' || direction === 'desc' ? { key, direction } : null)
  }
  const openAdd = () => setForm({ open: true, partner: null })

  const rowActions = (row: Partner): RowAction[] => [
    ...(row.archived ? [] : [{ label: 'Edit', icon: Pencil, onSelect: () => setForm({ open: true, partner: row }) }]),
    row.archived ? { label: 'Restore', icon: ArchiveRestore, onSelect: () => restore.mutate(row.id) } : { label: 'Archive', icon: Archive, onSelect: () => setConfirm({ kind: 'archive', partner: row }) },
    { label: 'Delete', icon: Trash2, destructive: true, onSelect: () => setConfirm({ kind: 'delete', partner: row }) },
  ]

  const filtering = chips.length > 0 || list.search.trim() !== ''
  const empty = filtering ? (
    <EmptyState icon={Handshake} title="No partners match" description="Try a different name, contact or phone number, or clear the filters." action={<Button variant="outline" onClick={() => { clearFilters(); list.setSearch('') }}>Clear search and filters</Button>} />
  ) : tab === 'archived' ? (
    <EmptyState icon={Archive} title="Nothing archived" description="Partners you no longer buy from can be archived. They are kept here and can be restored." />
  ) : (
    <EmptyState icon={Handshake} title="No partners yet" description="Add the suppliers and vendors you buy from, so their contacts and terms are one tap away when stock runs low." action={<Button onClick={openAdd}><Plus /> Add Partner</Button>} />
  )

  return (
    <div className="space-y-5">
      <PageHeader
        title="Partners"
        help="Suppliers sell you the goods you stock. Vendors provide services to your business."
        subtitle="The suppliers and vendors your business buys from"
        actions={
          <>
            <Button variant="outline" onClick={() => setBulkOpen(true)}><FileText /> Bulk Operations</Button>
            <Button onClick={openAdd}><Plus /> Add Partner</Button>
          </>
        }
      />

      <StatGrid>
        <StatCard label="Active" icon={Handshake} value={active.length} loading={partners.isLoading} />
        <StatCard label="Suppliers" icon={Truck} value={active.filter((p) => p.kind === 'supplier').length} loading={partners.isLoading} />
        <StatCard label="Vendors" icon={Wrench} value={active.filter((p) => p.kind === 'vendor').length} loading={partners.isLoading} />
        <StatCard label="Archived" icon={Archive} value={archivedCount} loading={partners.isLoading} />
      </StatGrid>

      <CountTabs<Tab>
        tabs={[{ value: 'active', label: 'Active', count: all ? active.length : undefined }, { value: 'archived', label: 'Archived', count: all ? archivedCount : undefined }]}
        value={tab}
        onValueChange={(next) => { setTab(next); clearFilters(); list.setSearch('') }}
      />

      <ListToolbar
        search={list.search}
        onSearchChange={list.setSearch}
        searchPlaceholder="Search name, contact or phone"
        filterMenu={filterMenu}
        filterCount={chips.length}
        sortOptions={partnerSortOptions}
        sortValue={sortChoice}
        onSortChange={changeSort}
        sortLabel={sortChoice === 'default' ? 'Sort' : undefined}
        chips={chips}
        resultSummary={chips.length > 0 ? `${plural(list.total, 'partner')}` : undefined}
        onClearAll={clearFilters}
      />

      <DataTable
        columns={partnerColumns}
        rows={list.pageRows}
        rowKey={(row) => row.id}
        sort={list.sort}
        onSortToggle={(key) => { setSortChoice('default'); list.toggleSort(key) }}
        rowActions={rowActions}
        onRowClick={(row) => !row.archived && setForm({ open: true, partner: row })}
        loading={partners.isLoading}
        error={partners.error}
        onRetry={() => void partners.refetch()}
        empty={empty}
        minWidth={860}
      />
      <TablePagination page={list.page} pageCount={list.pageCount} pageSize={list.pageSize} total={list.total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} />

      <PartnerForm open={form.open} onOpenChange={(open) => setForm((current) => ({ ...current, open }))} partner={form.partner} />
      <BulkOperationsDialog open={bulkOpen} onOpenChange={setBulkOpen} rows={list.filtered} spec={partnerBulkSpec} />
      <ConfirmDialog
        open={Boolean(confirm)}
        onOpenChange={(open) => !open && closeConfirm()}
        title={confirm?.kind === 'delete' ? `Delete ${confirm.partner.name}?` : `Archive ${confirm?.partner.name ?? 'partner'}?`}
        description={confirm?.kind === 'delete' ? 'This removes the partner and their contact details for good. It cannot be undone.' : 'They leave your active list. Their details are kept, and you can restore them at any time.'}
        confirmLabel={confirm?.kind === 'delete' ? 'Delete partner' : 'Archive partner'}
        destructive
        loading={archive.isPending || remove.isPending}
        onConfirm={() => confirm && (confirm.kind === 'delete' ? remove.mutate(confirm.partner) : archive.mutate(confirm.partner.id))}
      />
    </div>
  )
}
