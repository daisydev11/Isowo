import { Building2, ExternalLink, Handshake, Phone, Plus, Truck, Wallet } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Avatar, DataTable, EmptyState, ListToolbar, MoneyText, PageHeader, StatCard, StatGrid, TablePagination, type DataTableColumn } from '@/components/shared'
import { useToolRecords } from '@/components/tools/useToolRecords'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { usePartners } from '@/hooks/queries'
import { useListState } from '@/hooks/useListState'
import { paths } from '@/navigation/paths'
import type { Partner } from '@/types'
import { formatDate, plural } from '@/utils/format'

interface Row { partner: Partner; open: number; onOrder: number; received: number; lastOrder: string | null }

const SORTS = [{ value: 'name', label: 'Name A to Z' }, { value: 'onOrder', label: 'Most on order' }, { value: 'received', label: 'Most bought' }, { value: 'lastOrder', label: 'Latest order' }]

/** A buying view of Partners: the same records, with what each one has been sent in purchase orders. */
export default function VendorsTool() {
  const navigate = useNavigate()
  const partners = usePartners({ archived: false })
  const orders = useToolRecords('purchase-order')

  const rows = useMemo<Row[]>(() => (partners.data ?? []).map((partner) => {
    const mine = (orders.data ?? []).filter((o) => o.partyId === partner.id)
    const open = mine.filter((o) => o.status === 'ordered')
    return {
      partner, open: open.length, onOrder: open.reduce((sum, o) => sum + o.total, 0),
      received: mine.filter((o) => o.status === 'received').reduce((sum, o) => sum + o.total, 0),
      lastOrder: mine.length ? mine.map((o) => o.createdAt).sort().reverse()[0] : null,
    }
  }), [partners.data, orders.data])

  const list = useListState<Row>({
    rows,
    searchText: (r) => `${r.partner.name} ${r.partner.contactName ?? ''} ${r.partner.phone ?? ''} ${r.partner.email ?? ''}`,
    sortValue: (r, key) => (key === 'onOrder' ? r.onOrder : key === 'received' ? r.received : key === 'lastOrder' ? r.lastOrder : r.partner.name),
    initialSort: { key: 'name', direction: 'asc' },
  })
  const loading = partners.isLoading || orders.isLoading
  const newOrder = (partnerId?: string) => navigate(paths.tool('purchase-orders'), { state: partnerId ? { partyId: partnerId } : undefined })

  const columns: DataTableColumn<Row>[] = [
    { key: 'name', header: 'Vendor', sortable: true, cell: (r) => <div className="flex items-center gap-3"><Avatar name={r.partner.name} /><div className="min-w-0"><p className="truncate font-semibold">{r.partner.name}</p><Badge variant="neutral" className="mt-0.5 capitalize">{r.partner.kind}</Badge></div></div> },
    { key: 'contact', header: 'Contact', hideBelow: 'md', cell: (r) => r.partner.contactName || r.partner.phone || r.partner.email ? <div><p>{r.partner.contactName ?? r.partner.email ?? ''}</p>{r.partner.phone && <p className="tabular flex items-center gap-1 text-[13px] text-muted-foreground"><Phone className="size-3.5" /> {r.partner.phone}</p>}</div> : <span className="text-muted-foreground">No contact saved</span> },
    { key: 'onOrder', header: 'On order', sortable: true, align: 'right', cell: (r) => r.open ? <div><MoneyText value={r.onOrder} className="font-semibold" /><p className="text-[13px] text-muted-foreground">{plural(r.open, 'open order')}</p></div> : <span className="text-muted-foreground">Nothing open</span> },
    { key: 'received', header: 'Bought so far', sortable: true, align: 'right', hideBelow: 'sm', cell: (r) => <MoneyText value={r.received} /> },
    { key: 'lastOrder', header: 'Last order', sortable: true, hideBelow: 'lg', cell: (r) => (r.lastOrder ? formatDate(r.lastOrder) : <span className="text-muted-foreground">Never</span>) },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Vendors"
        help="The suppliers and vendors saved in Partners, seen from the buying side: what is on order with each and what you have bought so far."
        subtitle="Who you buy from, and what is on order with each"
        actions={<><Button variant="outline" asChild><Link to={paths.partners}><Handshake /> Manage in Partners</Link></Button><Button onClick={() => newOrder()}><Plus /> New purchase order</Button></>}
      />
      <StatGrid columns={3}>
        <StatCard label="Vendors" icon={Building2} loading={loading} value={rows.length} caption={`${rows.filter((r) => r.open > 0).length} with an open order`} />
        <StatCard label="On order" icon={Truck} loading={loading} value={<MoneyText value={rows.reduce((sum, r) => sum + r.onOrder, 0)} />} caption={plural(rows.reduce((sum, r) => sum + r.open, 0), 'open order')} />
        <StatCard label="Bought so far" icon={Wallet} loading={loading} value={<MoneyText value={rows.reduce((sum, r) => sum + r.received, 0)} />} caption="Received purchase orders" />
      </StatGrid>
      <ListToolbar search={list.search} onSearchChange={list.setSearch} searchPlaceholder="Search vendors by name, contact or phone" sortOptions={SORTS} sortValue={list.sort?.key ?? 'name'} onSortChange={(key) => list.setSort({ key, direction: key === 'name' ? 'asc' : 'desc' })} />
      <DataTable
        columns={columns}
        rows={list.pageRows}
        rowKey={(r) => r.partner.id}
        sort={list.sort}
        onSortToggle={list.toggleSort}
        loading={loading}
        error={partners.error ?? orders.error}
        onRetry={() => { void partners.refetch(); void orders.refetch() }}
        minWidth={560}
        rowActions={(r) => [
          { label: 'New purchase order', icon: Truck, onSelect: () => newOrder(r.partner.id) },
          { label: 'Open in Partners', icon: ExternalLink, onSelect: () => navigate(paths.partners) },
        ]}
        empty={<EmptyState icon={Building2} title={list.search ? 'No vendors match that search' : 'No vendors yet'} description="Vendors come from Partners. Add a supplier there and it appears here, ready for its first purchase order." action={<Button asChild><Link to={paths.partners}>Add a supplier in Partners</Link></Button>} />}
      />
      {list.total > 0 && <TablePagination page={list.page} pageCount={list.pageCount} pageSize={list.pageSize} total={list.total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} />}
    </div>
  )
}
