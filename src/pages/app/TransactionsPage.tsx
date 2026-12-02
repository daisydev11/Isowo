import { Coins, FileDown, ReceiptText, ShoppingBag, ShoppingCart, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PAYMENT_STATUS_LABELS } from '@/components/sales/cart'
import { DataTable, EmptyState, ListToolbar, MoneyText, PageHeader, StatCard, StatGrid, TablePagination, type DataTableColumn } from '@/components/shared'
import { RegisterShifts } from '@/components/transactions/RegisterShifts'
import { TransactionDetail } from '@/components/transactions/TransactionDetail'
import { applyFilters, filterChips, NO_FILTERS, staffIn, TransactionFilterMenu, type TxFilters } from '@/components/transactions/transactionFilters'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useSales } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useSession } from '@/hooks/useAuth'
import { useListState } from '@/hooks/useListState'
import { paths } from '@/navigation/paths'
import { recordActivity } from '@/services'
import { PAYMENT_METHOD_LABELS, type Sale } from '@/types'
import { toCsv, downloadTextFile } from '@/utils/csv'
import { dayKey } from '@/utils/date'
import { formatDate, formatMoney, formatTime, plural } from '@/utils/format'

const SORTS = [
  { value: 'date:desc', label: 'Newest' },
  { value: 'date:asc', label: 'Oldest' },
  { value: 'amount:desc', label: 'Highest amount' },
  { value: 'amount:asc', label: 'Lowest amount' },
]
const STATUS_VARIANT = { paid: 'success', partial: 'warning', unpaid: 'danger-soft' } as const

const itemSummary = (sale: Sale) => (sale.items.length > 1 ? `${sale.items[0].name} +${sale.items.length - 1} more` : sale.items[0]?.name ?? '')
const methodSummary = (sale: Sale) => [...new Set(sale.payments.map((p) => PAYMENT_METHOD_LABELS[p.method]))].join(', ') || 'No payment yet'
const searchText = (s: Sale) => [s.receiptNo, s.customerName, s.billedByName, ...s.items.map((i) => `${i.name} ${i.variantName ?? ''}`)].join(' ')
const sortValue = (s: Sale, key: string) =>
  ({ date: s.createdAt, receipt: s.receiptNo, customer: s.customerName, item: s.items[0]?.name ?? '', billedBy: s.billedByName, payment: s.paymentStatus, amount: s.total })[key]

const columns: DataTableColumn<Sale>[] = [
  { key: 'date', header: 'Date', sortable: true, cell: (s) => <span className="whitespace-nowrap">{formatDate(s.createdAt)}<span className="block text-[13px] text-muted-foreground">{formatTime(s.createdAt)}</span></span> },
  { key: 'receipt', header: 'Receipt No.', sortable: true, cell: (s) => <span className="tabular whitespace-nowrap font-medium">{s.receiptNo}</span> },
  { key: 'customer', header: 'Customer', sortable: true, cell: (s) => <span className="block max-w-[180px] truncate">{s.customerName}</span> },
  { key: 'item', header: 'Item', sortable: true, cell: (s) => <span className="block max-w-[220px] truncate">{itemSummary(s)}</span> },
  { key: 'billedBy', header: 'Billed By', sortable: true, cell: (s) => <span className="block max-w-[160px] truncate">{s.billedByName}</span> },
  {
    key: 'payment', header: 'Payment', sortable: true,
    cell: (s) => (
      <span className="flex flex-col items-start gap-1">
        <span className="whitespace-nowrap text-[13px] text-muted-foreground">{methodSummary(s)}</span>
        {s.status === 'completed' ? <Badge variant={STATUS_VARIANT[s.paymentStatus]} shape="pill">{PAYMENT_STATUS_LABELS[s.paymentStatus]}</Badge> : <Badge variant="neutral" shape="pill">{s.status === 'voided' ? 'Voided' : 'Returned'}</Badge>}
      </span>
    ),
  },
  { key: 'amount', header: 'Amount', sortable: true, align: 'right', cell: (s) => <MoneyText value={s.total} className={s.status === 'completed' ? 'font-semibold' : 'text-muted-foreground line-through'} /> },
]

export default function TransactionsPage() {
  const { store } = useSession()
  const sales = useSales()
  const [filters, setFilters] = useState<TxFilters>(NO_FILTERS)
  const [openId, setOpenId] = useState<string | null>(null)
  const [shiftsOpen, setShiftsOpen] = useState(false)

  const all = useMemo(() => sales.data ?? [], [sales.data])
  const staff = useMemo(() => staffIn(all), [all])
  const filtered = useMemo(() => applyFilters(all, filters), [all, filters])
  const list = useListState<Sale>({ rows: filtered, searchText, sortValue, initialSort: { key: 'date', direction: 'desc' } })
  const chips = filterChips(filters, staff, (next) => { setFilters(next); list.setPage(1) })
  const filtering = chips.length > 0 || list.search.trim() !== ''

  // Same sums as the sales service's summary, over the rows the filters leave in.
  const stats = useMemo(() => {
    const completed = filtered.filter((s) => s.status === 'completed')
    const net = completed.reduce((sum, s) => sum + s.total, 0)
    const returns = filtered.filter((s) => s.status === 'returned').reduce((sum, s) => sum + s.total, 0)
    return { net, gross: net + returns, returns, count: completed.length, avg: completed.length ? net / completed.length : 0 }
  }, [filtered])

  const logExport = useAppMutation(recordActivity, {
    success: (_e, input) => ({ title: 'Export downloaded', detail: `${input.summary}.` }),
    errorTitle: 'Export not logged',
  })
  const exportCsv = () => {
    const rows = list.filtered
    const csv = toCsv(
      ['Date', 'Time', 'Receipt No.', 'Customer', 'Items', 'Billed By', 'Payment Method', 'Payment Status', 'Sale Status', 'Subtotal', 'Discount', 'Tax', 'Total', 'Paid', 'Balance'],
      rows.map((s) => [formatDate(s.createdAt), formatTime(s.createdAt), s.receiptNo, s.customerName, s.items.map((i) => `${i.quantity} x ${i.name}${i.variantName ? ` (${i.variantName})` : ''}`).join('; '), s.billedByName, methodSummary(s), PAYMENT_STATUS_LABELS[s.paymentStatus], s.status, s.subtotal, s.discountAmount, s.taxAmount, s.total, s.amountPaid, s.balance]),
    )
    downloadTextFile(`transactions-${dayKey(new Date())}.csv`, csv)
    logExport.mutate({ action: 'EXPORT', resourceType: 'Sale', summary: `Exported ${plural(rows.length, 'transaction')} from ${store.name} to CSV`, details: { rows: rows.length } })
  }

  const sortKey = list.sort ? `${list.sort.key}:${list.sort.direction}` : 'date:desc'
  const selected = openId ? all.find((s) => s.id === openId) ?? null : null

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transactions"
        help="Every sale recorded in this store. Open one to see its receipt, take a payment, or void it."
        subtitle={`Sales recorded at ${store.name}`}
        actions={
          <>
            <Button variant="outline" disabled={list.total === 0} loading={logExport.isPending} onClick={exportCsv}><FileDown /> Export</Button>
            <Button variant="outline" onClick={() => setShiftsOpen(true)}><Wallet /> Register Shifts</Button>
            <Button asChild><Link to={paths.newSale}><ShoppingCart /> New Sale</Link></Button>
          </>
        }
      />

      <StatGrid columns={3}>
        <StatCard label="Transaction Value" icon={Coins} loading={sales.isLoading} value={<MoneyText value={stats.net} />} caption={<>Before returns: {formatMoney(stats.gross)} · {stats.returns > 0 ? `${formatMoney(stats.returns)} returned` : 'nothing returned'}</>} />
        <StatCard label="Completed Sales" icon={ReceiptText} loading={sales.isLoading} value={stats.count} caption="Voided and fully returned sales are left out" />
        <StatCard label="Avg. Sale (Net)" icon={Coins} loading={sales.isLoading} value={<MoneyText value={stats.avg} />} caption={stats.count > 0 ? `Across ${plural(stats.count, 'completed sale')}` : undefined} />
      </StatGrid>

      <ListToolbar
        search={list.search}
        onSearchChange={list.setSearch}
        searchPlaceholder="Search receipt, customer, item or staff"
        filterMenu={<TransactionFilterMenu filters={filters} onChange={(next) => { setFilters(next); list.setPage(1) }} staff={staff} />}
        filterCount={chips.length}
        sortOptions={SORTS}
        sortValue={sortKey}
        onSortChange={(value) => { const [key, direction] = value.split(':'); list.setSort({ key, direction: direction === 'asc' ? 'asc' : 'desc' }) }}
        chips={chips}
        resultSummary={filtering ? plural(list.total, 'sale') : undefined}
        onClearAll={() => { setFilters(NO_FILTERS); list.setPage(1) }}
      />

      <DataTable
        columns={columns}
        rows={list.pageRows}
        rowKey={(s) => s.id}
        sort={list.sort}
        onSortToggle={list.toggleSort}
        onRowClick={(s) => setOpenId(s.id)}
        loading={sales.isLoading}
        error={sales.error}
        onRetry={() => void sales.refetch()}
        minWidth={920}
        empty={
          filtering ? (
            <EmptyState icon={ShoppingBag} title="No sales match" description="Nothing fits this search and these filters. Widen the dates in Filters or clear them to see everything." action={<Button variant="outline" onClick={() => { setFilters(NO_FILTERS); list.setSearch('') }}>Clear search and filters</Button>} />
          ) : (
            <EmptyState icon={ShoppingBag} title="No sales to show yet" description="Each sale you complete is listed here with its receipt. Record your first one to get started." action={<Button asChild><Link to={paths.newSale}><ShoppingCart /> Record a sale</Link></Button>} />
          )
        }
      />
      {list.total > 0 && <TablePagination page={list.page} pageCount={list.pageCount} pageSize={list.pageSize} total={list.total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} />}

      <TransactionDetail sale={selected} onOpenChange={(open) => { if (!open) setOpenId(null) }} />
      <RegisterShifts open={shiftsOpen} onOpenChange={setShiftsOpen} sales={all} />
    </div>
  )
}
