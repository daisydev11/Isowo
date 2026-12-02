import { Archive, ArchiveRestore, BarChart3, Eye, FileText, Pencil, Plus, Trash2, UserPlus, Users, UserX, Wallet } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { BulkOperationsDialog } from '@/components/customers/BulkOperationsDialog'
import { CustomerDetail } from '@/components/customers/CustomerDetail'
import { CustomerForm } from '@/components/customers/CustomerForm'
import { CustomerInsights } from '@/components/customers/CustomerInsights'
import { customerBulkSpec } from '@/components/customers/customerBulk'
import { customerColumns, customerSearchText, customerSortOptions, customerSortValue } from '@/components/customers/customerColumns'
import { applyCustomerFilters, CustomerFilterMenu, customerFilterChips, distinctTags, NO_FILTERS } from '@/components/customers/customerFilters'
import { ConfirmDialog, CountTabs, DataTable, EmptyState, ListToolbar, MoneyText, PageHeader, StatCard, StatGrid, TablePagination, type RowAction } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { useCustomers, useCustomersSummary } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useListState } from '@/hooks/useListState'
import { archiveCustomer, deleteCustomer, restoreCustomer } from '@/services'
import type { CustomerWithStats } from '@/types'
import { plural } from '@/utils/format'

type Tab = 'active' | 'archived'
type FormState = { open: boolean; customer: CustomerWithStats | null; focus?: 'address' }

export default function CustomersPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('active')
  const [filters, setFilters] = useState(NO_FILTERS)
  const [sortChoice, setSortChoice] = useState('default')
  const [form, setForm] = useState<FormState>({ open: false, customer: null })
  const [detailId, setDetailId] = useState<string | null>(null)
  const [insightsOpen, setInsightsOpen] = useState(false)
  const [bulkOpen, setBulkOpen] = useState(false)
  const [confirm, setConfirm] = useState<{ kind: 'archive' | 'delete'; customer: CustomerWithStats } | null>(null)

  const summary = useCustomersSummary()
  const customers = useCustomers({ archived: tab === 'archived' })
  const allRows = customers.data
  const filteredRows = useMemo(() => applyCustomerFilters(allRows ?? [], filters), [allRows, filters])
  const list = useListState({ rows: filteredRows, searchText: customerSearchText, sortValue: customerSortValue })
  const tags = useMemo(() => distinctTags(allRows ?? []), [allRows])
  const chips = customerFilterChips(filters, setFilters)
  const detail = allRows?.find((c) => c.id === detailId) ?? null

  // Arriving from the dashboard or the command palette with "add a customer".
  useEffect(() => {
    if ((location.state as { openCreate?: boolean } | null)?.openCreate) {
      setForm({ open: true, customer: null })
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location, navigate])

  const closeConfirm = () => setConfirm(null)
  const archive = useAppMutation(archiveCustomer, { errorTitle: 'Customer not archived', success: (c) => ({ title: 'Customer archived', detail: `${c.name} moved to the Archived tab.` }), onSuccess: closeConfirm })
  const restore = useAppMutation(restoreCustomer, { errorTitle: 'Customer not restored', success: (c) => ({ title: 'Customer restored', detail: `${c.name} is back in your active list.` }) })
  const remove = useAppMutation((customer: CustomerWithStats) => deleteCustomer(customer.id), {
    errorTitle: 'Customer not deleted',
    success: (_, customer) => ({ title: 'Customer deleted', detail: `${customer.name} was removed for good.` }),
    onSuccess: closeConfirm,
  })

  const changeSort = (value: string) => {
    setSortChoice(value)
    const [key, direction] = value.split(':')
    list.setSort(direction === 'asc' || direction === 'desc' ? { key, direction } : null)
  }
  const openEdit = (customer: CustomerWithStats, focus?: 'address') => { setDetailId(null); setForm({ open: true, customer, focus }) }
  const openAdd = () => setForm({ open: true, customer: null })

  const rowActions = (row: CustomerWithStats): RowAction[] => [
    { label: 'View details', icon: Eye, onSelect: () => setDetailId(row.id) },
    ...(row.archived ? [] : [{ label: 'Edit', icon: Pencil, onSelect: () => openEdit(row) }]),
    row.archived
      ? { label: 'Restore', icon: ArchiveRestore, onSelect: () => restore.mutate(row.id) }
      : { label: row.isWalkIn ? 'Archive (built in)' : 'Archive', icon: Archive, disabled: row.isWalkIn, onSelect: () => setConfirm({ kind: 'archive', customer: row }) },
    { label: row.isWalkIn ? 'Delete (built in)' : 'Delete', icon: Trash2, destructive: true, disabled: row.isWalkIn, onSelect: () => setConfirm({ kind: 'delete', customer: row }) },
  ]

  const filtering = chips.length > 0 || list.search.trim() !== ''
  const empty = filtering ? (
    <EmptyState icon={Users} title="No customers match" description="Try a different name, phone number or customer ID, or clear the filters." action={<Button variant="outline" onClick={() => { setFilters(NO_FILTERS); list.setSearch('') }}>Clear search and filters</Button>} />
  ) : tab === 'archived' ? (
    <EmptyState icon={Archive} title="Nothing archived" description="Customers you archive are kept here with their history, and can be restored at any time." />
  ) : (
    <EmptyState icon={Users} title="No customers yet" description="Save your first customer to track what they buy and when they last came in." action={<Button onClick={openAdd}><Plus /> Add Customer</Button>} />
  )

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customers"
        help="Everyone who buys from you, what they have spent and when they last came in."
        subtitle="Keep track of the people who buy from you"
        actions={
          <>
            <Button variant="outline" onClick={() => setInsightsOpen(true)}><BarChart3 /> Insights</Button>
            <Button variant="outline" onClick={() => setBulkOpen(true)}><FileText /> Bulk Operations</Button>
            <Button onClick={openAdd}><Plus /> Add Customer</Button>
          </>
        }
      />

      <StatGrid>
        <StatCard label="Active" icon={Users} value={summary.data?.active ?? 0} loading={summary.isLoading} />
        <StatCard label="New this month" icon={UserPlus} value={summary.data?.newThisMonth ?? 0} loading={summary.isLoading} />
        <StatCard label="Avg. spend" icon={Wallet} value={<MoneyText value={summary.data?.avgSpend ?? 0} />} loading={summary.isLoading} />
        <StatCard label="Inactive 30d+" icon={UserX} value={summary.data?.inactive30d ?? 0} loading={summary.isLoading} />
      </StatGrid>

      <CountTabs<Tab>
        tabs={[{ value: 'active', label: 'Active', count: summary.data?.active }, { value: 'archived', label: 'Archived', count: summary.data?.archived }]}
        value={tab}
        onValueChange={(next) => { setTab(next); setFilters(NO_FILTERS); list.setSearch('') }}
      />

      <ListToolbar
        search={list.search}
        onSearchChange={list.setSearch}
        searchPlaceholder="Search name, phone or customer ID"
        filterMenu={<CustomerFilterMenu filters={filters} onChange={setFilters} tags={tags} />}
        filterCount={chips.length}
        sortOptions={customerSortOptions}
        sortValue={sortChoice}
        onSortChange={changeSort}
        sortLabel={sortChoice === 'default' ? 'Sort' : undefined}
        chips={chips}
        resultSummary={chips.length > 0 ? `${plural(list.total, 'customer')}` : undefined}
        onClearAll={() => setFilters(NO_FILTERS)}
      />

      <DataTable
        columns={customerColumns((row) => openEdit(row, 'address'))}
        rows={list.pageRows}
        rowKey={(row) => row.id}
        sort={list.sort}
        onSortToggle={(key) => { setSortChoice('default'); list.toggleSort(key) }}
        rowActions={rowActions}
        onRowClick={(row) => setDetailId(row.id)}
        loading={customers.isLoading}
        error={customers.error}
        onRetry={() => void customers.refetch()}
        empty={empty}
        minWidth={860}
      />
      <TablePagination page={list.page} pageCount={list.pageCount} pageSize={list.pageSize} total={list.total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} />

      <CustomerForm open={form.open} onOpenChange={(open) => setForm((current) => ({ ...current, open }))} customer={form.customer} focusField={form.focus} />
      <CustomerDetail customer={detail} onOpenChange={(open) => !open && setDetailId(null)} onEdit={(customer) => openEdit(customer)} />
      <CustomerInsights open={insightsOpen} onOpenChange={setInsightsOpen} />
      <BulkOperationsDialog open={bulkOpen} onOpenChange={setBulkOpen} rows={list.filtered} spec={customerBulkSpec} />
      <ConfirmDialog
        open={Boolean(confirm)}
        onOpenChange={(open) => !open && closeConfirm()}
        title={confirm?.kind === 'delete' ? `Delete ${confirm.customer.name}?` : `Archive ${confirm?.customer.name ?? 'customer'}?`}
        description={confirm?.kind === 'delete' ? 'This removes the customer for good and cannot be undone. Customers with sales on record can only be archived.' : 'They leave your active list and the New Sale picker. Their purchase history is kept, and you can restore them at any time.'}
        confirmLabel={confirm?.kind === 'delete' ? 'Delete customer' : 'Archive customer'}
        destructive
        loading={archive.isPending || remove.isPending}
        onConfirm={() => confirm && (confirm.kind === 'delete' ? remove.mutate(confirm.customer) : archive.mutate(confirm.customer.id))}
      />
    </div>
  )
}
