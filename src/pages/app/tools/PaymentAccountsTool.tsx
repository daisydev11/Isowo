import { Banknote, CreditCard, Landmark, Settings2, Smartphone, Wallet, type LucideIcon } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { DataTable, EmptyState, ListToolbar, MoneyText, PageHeader, StatCard, StatGrid, TablePagination, type DataTableColumn } from '@/components/shared'
import { PeriodControl, usePeriod } from '@/components/tools/PeriodControl'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useSales, useStoreSettings } from '@/hooks/queries'
import { useListState } from '@/hooks/useListState'
import { paths } from '@/navigation/paths'
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from '@/types'
import { inRange } from '@/utils/date'
import { formatDate, formatTime, plural } from '@/utils/format'

interface PaymentRow {
  id: string
  paidAt: string
  receiptNo: string
  customerName: string
  method: PaymentMethod
  amount: number
  reference?: string
}

const METHODS: { method: PaymentMethod; icon: LucideIcon }[] = [
  { method: 'cash', icon: Banknote },
  { method: 'transfer', icon: Landmark },
  { method: 'pos', icon: Smartphone },
  { method: 'card', icon: CreditCard },
]

const SORTS = [{ value: 'newest', label: 'Newest' }, { value: 'oldest', label: 'Oldest' }, { value: 'highest', label: 'Highest amount' }]

export default function PaymentAccountsTool() {
  const { period, setPeriod, range, text, name } = usePeriod('30d')
  const sales = useSales({ status: 'completed' })
  const store = useStoreSettings()

  const payments = useMemo<PaymentRow[]>(
    () => (sales.data ?? []).flatMap((s) => s.payments.filter((p) => inRange(p.paidAt, range)).map((p) => ({ id: p.id, paidAt: p.paidAt, receiptNo: s.receiptNo, customerName: s.customerName, method: p.method, amount: p.amount, reference: p.reference }))),
    [sales.data, range],
  )
  const totals = useMemo(() => {
    const map = new Map<PaymentMethod, { amount: number; count: number }>()
    payments.forEach((p) => { const t = map.get(p.method) ?? { amount: 0, count: 0 }; map.set(p.method, { amount: t.amount + p.amount, count: t.count + 1 }) })
    return map
  }, [payments])
  const grand = payments.reduce((sum, p) => sum + p.amount, 0)

  const list = useListState<PaymentRow>({
    rows: payments,
    searchText: (p) => `${p.receiptNo} ${p.customerName} ${PAYMENT_METHOD_LABELS[p.method]} ${p.reference ?? ''}`,
    sortValue: (p, key) => (key === 'amount' ? p.amount : key === 'customer' ? p.customerName : key === 'method' ? p.method : p.paidAt),
    initialSort: { key: 'date', direction: 'desc' },
  })
  const sortValue = list.sort?.key === 'amount' ? 'highest' : list.sort?.direction === 'asc' ? 'oldest' : 'newest'
  const account = store.data?.payments
  const transfer = totals.get('transfer')

  const columns: DataTableColumn<PaymentRow>[] = [
    { key: 'date', header: 'Date', sortable: true, cell: (p) => <div><p className="font-medium">{formatDate(p.paidAt)}</p><p className="text-[13px] text-muted-foreground">{formatTime(p.paidAt)}</p></div> },
    { key: 'receipt', header: 'Receipt No.', cell: (p) => <span className="tabular">{p.receiptNo}</span> },
    { key: 'customer', header: 'Customer', sortable: true, hideBelow: 'sm', cell: (p) => p.customerName },
    { key: 'method', header: 'Paid by', sortable: true, cell: (p) => <Badge variant={p.method === 'transfer' ? 'primary' : 'neutral'}>{PAYMENT_METHOD_LABELS[p.method]}</Badge> },
    { key: 'amount', header: 'Amount', sortable: true, align: 'right', cell: (p) => <MoneyText value={p.amount} className="font-semibold" /> },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payment Accounts"
        help="Where your money came in: totals for each way customers paid, and the bank account your transfers land in."
        subtitle={<span className="tabular">{name} · {text}</span>}
        actions={<><PeriodControl value={period} onChange={setPeriod} /><Button variant="outline" asChild><Link to={paths.settingsPage.payments}><Settings2 /> Payment settings</Link></Button></>}
      />
      <StatGrid>
        {METHODS.map(({ method, icon }) => (
          <StatCard key={method} label={PAYMENT_METHOD_LABELS[method]} icon={icon} loading={sales.isLoading} value={<MoneyText value={totals.get(method)?.amount ?? 0} />} caption={plural(totals.get(method)?.count ?? 0, 'payment')} />
        ))}
      </StatGrid>
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="flex items-center gap-4 border-primary/20 bg-primary-soft p-5">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-background text-primary"><Wallet className="size-5" /></span>
          <div className="min-w-0">
            <p className="text-[15px] text-muted-foreground">Total received</p>
            <p className="tabular text-[22px] font-bold leading-7"><MoneyText value={grand} /></p>
            <p className="text-[13px] text-muted-foreground">{plural(payments.length, 'payment')} across every method</p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-5">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-primary/15 bg-primary-soft text-primary"><Landmark className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] text-muted-foreground">Transfer account</p>
            {account?.accountNumber ? (
              <>
                <p className="truncate text-base font-semibold">{account.bankName || 'Bank account'} · <span className="tabular">{account.accountNumber}</span></p>
                <p className="truncate text-[13px] text-muted-foreground">{account.accountName || 'Account name not set'} · <MoneyText value={transfer?.amount ?? 0} /> from {plural(transfer?.count ?? 0, 'transfer')}</p>
              </>
            ) : (
              <>
                <p className="text-base font-semibold"><MoneyText value={transfer?.amount ?? 0} /> by transfer</p>
                <p className="text-[13px] text-muted-foreground">No bank account saved yet. <Link to={paths.settingsPage.payments} className="font-medium text-primary hover:underline">Add your account details</Link></p>
              </>
            )}
          </div>
        </Card>
      </div>
      <ListToolbar
        search={list.search}
        onSearchChange={list.setSearch}
        searchPlaceholder="Search payments by receipt, customer or method"
        sortOptions={SORTS}
        sortValue={sortValue}
        onSortChange={(v) => list.setSort(v === 'highest' ? { key: 'amount', direction: 'desc' } : { key: 'date', direction: v === 'oldest' ? 'asc' : 'desc' })}
      />
      <DataTable
        columns={columns}
        rows={list.pageRows}
        rowKey={(p) => p.id}
        sort={list.sort}
        onSortToggle={list.toggleSort}
        loading={sales.isLoading}
        error={sales.error}
        onRetry={() => void sales.refetch()}
        minWidth={560}
        empty={<EmptyState icon={Landmark} title={list.search ? 'No payments match that search' : 'No payments in these dates'} description="Each payment taken at checkout, and each later payment on a credit sale, is listed here." action={<Button asChild><Link to={paths.newSale}>Record a sale</Link></Button>} />}
      />
      {list.total > 0 && <TablePagination page={list.page} pageCount={list.pageCount} pageSize={list.pageSize} total={list.total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} />}
    </div>
  )
}
