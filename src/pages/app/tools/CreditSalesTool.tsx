import { BookOpen, CircleAlert, HandCoins, Hourglass, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Avatar, CountTabs, DataTable, EmptyState, ListToolbar, MoneyText, PageHeader, StatCard, StatGrid, TablePagination, type DataTableColumn } from '@/components/shared'
import { CREDIT_TERM_DAYS, CreditPaymentForm, daysLeft, DueBadge } from '@/components/tools/CreditPaymentForm'
import { Button } from '@/components/ui/button'
import { useSales } from '@/hooks/queries'
import { useListState } from '@/hooks/useListState'
import { paths } from '@/navigation/paths'
import type { Sale } from '@/types'
import { formatDate, plural } from '@/utils/format'

interface Row { customerId: string; name: string; sales: Sale[]; owed: number; billed: number; days: number; oldest: string }
type Tab = 'all' | 'overdue' | 'soon'

const SORTS = [{ value: 'owed', label: 'Owes most' }, { value: 'days', label: 'Due soonest' }, { value: 'name', label: 'Name A to Z' }]

export default function CreditSalesTool() {
  const sales = useSales({ status: 'completed' })
  const [tab, setTab] = useState<Tab>('all')
  const [payFor, setPayFor] = useState<string | null>(null)

  const groups = useMemo<Row[]>(() => {
    const map = new Map<string, Sale[]>()
    ;(sales.data ?? []).filter((s) => s.balance > 0).forEach((s) => map.set(s.customerId, [...(map.get(s.customerId) ?? []), s]))
    return [...map.entries()].map(([customerId, list]) => {
      const ordered = [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      return { customerId, name: ordered[0].customerName, sales: ordered, owed: ordered.reduce((sum, s) => sum + s.balance, 0), billed: ordered.reduce((sum, s) => sum + s.total, 0), days: daysLeft(ordered[0]), oldest: ordered[0].createdAt }
    })
  }, [sales.data])
  const overdue = groups.filter((g) => g.days < 0)
  const soon = groups.filter((g) => g.days >= 0 && g.days <= 7)
  const shown = tab === 'overdue' ? overdue : tab === 'soon' ? soon : groups

  const list = useListState<Row>({
    rows: shown,
    searchText: (g) => `${g.name} ${g.sales.map((s) => s.receiptNo).join(' ')}`,
    sortValue: (g, key) => (key === 'name' ? g.name : key === 'days' ? g.days : key === 'count' ? g.sales.length : g.owed),
    initialSort: { key: 'owed', direction: 'desc' },
  })
  const active = groups.find((g) => g.customerId === payFor)
  const owed = groups.reduce((sum, g) => sum + g.owed, 0)

  const columns: DataTableColumn<Row>[] = [
    { key: 'name', header: 'Customer', sortable: true, cell: (g) => <div className="flex items-center gap-3"><Avatar name={g.name} /><div className="min-w-0"><p className="truncate font-semibold">{g.name}</p><p className="tabular truncate text-[13px] text-muted-foreground">{g.sales.map((s) => s.receiptNo).slice(0, 2).join(', ')}{g.sales.length > 2 ? ` +${g.sales.length - 2}` : ''}</p></div></div> },
    { key: 'count', header: 'Open sales', sortable: true, align: 'right', hideBelow: 'md', cell: (g) => <span className="tabular">{g.sales.length}</span> },
    { key: 'oldest', header: 'Oldest sale', hideBelow: 'md', cell: (g) => formatDate(g.oldest) },
    { key: 'days', header: 'Due', sortable: true, cell: (g) => <DueBadge days={g.days} /> },
    { key: 'owed', header: 'Still owed', sortable: true, align: 'right', cell: (g) => <div><MoneyText value={g.owed} className="font-semibold" /><p className="tabular text-[13px] text-muted-foreground">of <MoneyText value={g.billed} compact /></p></div> },
    { key: 'pay', header: '', align: 'right', cell: (g) => <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setPayFor(g.customerId) }}><HandCoins /> Record payment</Button> },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Credit Sales"
        help={`Sales where the customer still owes money, grouped by customer. Each sale is treated as due ${CREDIT_TERM_DAYS} days after it was made.`}
        subtitle="Who owes you, how much, and when it falls due"
        actions={<><Button variant="outline" asChild><Link to={paths.settingsPage.creditReminders}>Credit reminders</Link></Button><Button asChild><Link to={paths.newSale}>New sale</Link></Button></>}
      />
      <StatGrid>
        <StatCard label="Total owed" icon={BookOpen} loading={sales.isLoading} value={<MoneyText value={owed} />} caption={plural(groups.reduce((sum, g) => sum + g.sales.length, 0), 'open sale')} />
        <StatCard label="Customers owing" icon={Users} loading={sales.isLoading} value={groups.length} />
        <StatCard label="Overdue" icon={CircleAlert} loading={sales.isLoading} variant={overdue.length ? 'warning' : 'default'} value={<MoneyText value={overdue.reduce((sum, g) => sum + g.owed, 0)} />} caption={plural(overdue.length, 'customer')} />
        <StatCard label="Due within 7 days" icon={Hourglass} loading={sales.isLoading} value={<MoneyText value={soon.reduce((sum, g) => sum + g.owed, 0)} />} caption={plural(soon.length, 'customer')} />
      </StatGrid>
      <CountTabs<Tab> value={tab} onValueChange={(next) => { setTab(next); list.setPage(1) }} tabs={[{ value: 'all', label: 'All', count: groups.length }, { value: 'overdue', label: 'Overdue', count: overdue.length }, { value: 'soon', label: 'Due soon', count: soon.length }]} />
      <ListToolbar search={list.search} onSearchChange={list.setSearch} searchPlaceholder="Search by customer or receipt number" sortOptions={SORTS} sortValue={list.sort?.key ?? 'owed'} onSortChange={(key) => list.setSort({ key, direction: key === 'owed' ? 'desc' : 'asc' })} />
      <DataTable
        columns={columns}
        rows={list.pageRows}
        rowKey={(g) => g.customerId}
        sort={list.sort}
        onSortToggle={list.toggleSort}
        onRowClick={(g) => setPayFor(g.customerId)}
        loading={sales.isLoading}
        error={sales.error}
        onRetry={() => void sales.refetch()}
        minWidth={640}
        empty={<EmptyState icon={BookOpen} title={list.search || tab !== 'all' ? 'Nothing owed here' : 'Nobody owes you anything'} description="When a saved customer pays part of a bill, or buys on credit, the balance shows up here until it is settled." action={<Button asChild><Link to={paths.newSale}>Start a sale</Link></Button>} />}
      />
      {list.total > 0 && <TablePagination page={list.page} pageCount={list.pageCount} pageSize={list.pageSize} total={list.total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} />}
      <CreditPaymentForm customerName={active?.name ?? ''} sales={active?.sales ?? []} open={Boolean(active)} onOpenChange={(open) => { if (!open) setPayFor(null) }} />
    </div>
  )
}
