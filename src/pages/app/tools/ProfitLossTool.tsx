import { CircleDollarSign, Download, Receipt, TrendingUp, Wallet } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { CardSkeleton, EmptyState, ErrorState, MoneyText, PageHeader, StatCard, StatCardsSkeleton, StatGrid } from '@/components/shared'
import { NetProfitChart, type ProfitPoint } from '@/components/tools/NetProfitChart'
import { PeriodControl, usePeriod } from '@/components/tools/PeriodControl'
import { ReportCard, ReportRow } from '@/components/tools/ReportCard'
import { Button } from '@/components/ui/button'
import { useExpenses, useSales } from '@/hooks/queries'
import { paths } from '@/navigation/paths'
import { recordActivity } from '@/services'
import type { ExpenseWithCategory, Sale } from '@/types'
import { downloadTextFile, toCsv } from '@/utils/csv'
import { dayKey } from '@/utils/date'
import { formatDayMonth, formatPercent } from '@/utils/format'
import { notify } from '@/utils/toast'

const DAY = 86_400_000

function statement(sales: Sale[], expenses: ExpenseWithCategory[]) {
  // Revenue leaves out tax collected: that money is owed to the tax office.
  const revenue = sales.reduce((sum, s) => sum + s.total - s.taxAmount, 0)
  const cogs = sales.reduce((sum, s) => sum + s.costTotal, 0)
  const byCategory = new Map<string, number>()
  expenses.forEach((e) => byCategory.set(e.categoryName, (byCategory.get(e.categoryName) ?? 0) + e.amount))
  const categories = [...byCategory.entries()].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount)
  const expenseTotal = categories.reduce((sum, c) => sum + c.amount, 0)
  const gross = revenue - cogs
  return { revenue, cogs, gross, categories, expenseTotal, net: gross - expenseTotal }
}

/** Net profit per day, or per month when the dates span more than two months. */
function series(sales: Sale[], expenses: ExpenseWithCategory[]): ProfitPoint[] {
  const stamps = [...sales.map((s) => s.createdAt), ...expenses.map((e) => e.date)].map((d) => new Date(d).getTime())
  if (stamps.length === 0) return []
  const first = Math.min(...stamps)
  const last = Math.max(...stamps)
  const monthly = last - first > 62 * DAY
  const keyOf = (iso: string) => (monthly ? dayKey(iso).slice(0, 7) : dayKey(iso))
  const totals = new Map<string, number>()
  for (let t = first; t <= last; t += DAY) totals.set(keyOf(new Date(t).toISOString()), 0)
  totals.set(keyOf(new Date(last).toISOString()), 0)
  sales.forEach((s) => totals.set(keyOf(s.createdAt), (totals.get(keyOf(s.createdAt)) ?? 0) + s.total - s.taxAmount - s.costTotal))
  expenses.forEach((e) => totals.set(keyOf(e.date), (totals.get(keyOf(e.date)) ?? 0) - e.amount))
  return [...totals.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, net]) => ({
    key, net: Math.round(net * 100) / 100,
    label: monthly ? new Date(`${key}-01T00:00`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }) : formatDayMonth(`${key}T00:00`),
  }))
}

export default function ProfitLossTool() {
  const { period, setPeriod, range, text, name } = usePeriod('30d')
  const sales = useSales({ range, status: 'completed' })
  const expenses = useExpenses({ range })
  const loading = sales.isLoading || expenses.isLoading
  const error = sales.error ?? expenses.error
  const report = useMemo(() => statement(sales.data ?? [], expenses.data ?? []), [sales.data, expenses.data])
  const chart = useMemo(() => series(sales.data ?? [], expenses.data ?? []), [sales.data, expenses.data])
  const hasData = (sales.data?.length ?? 0) + (expenses.data?.length ?? 0) > 0

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Revenue', 'Sales (after discounts, before tax)', report.revenue],
      ['Cost of goods', 'Cost of items sold', -report.cogs],
      ['Gross profit', '', report.gross],
      ...report.categories.map((c) => ['Expenses', c.name, -c.amount]),
      ['Total expenses', '', -report.expenseTotal],
      ['Net profit', '', report.net],
    ]
    downloadTextFile(`profit-and-loss-${dayKey(range.from)}-to-${dayKey(range.to)}.csv`, toCsv(['Section', 'Line', 'Amount (NGN)'], rows))
    void recordActivity({ action: 'EXPORT', resourceType: 'Sale', summary: `Exported Profit & Loss (${name})` })
    notify.success('Profit & Loss exported', `${name} saved as a CSV file.`)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Profit & Loss"
        help="What you earned from sales, what those items cost you, what you spent on running the business, and what is left."
        subtitle={<span className="tabular">{name} · {text}</span>}
        actions={<><PeriodControl value={period} onChange={setPeriod} /><Button variant="outline" onClick={exportCsv} disabled={!hasData}><Download /> Export CSV</Button></>}
      />
      {error ? (
        <ErrorState onRetry={() => { void sales.refetch(); void expenses.refetch() }} />
      ) : loading ? (
        <><StatCardsSkeleton /><div className="grid gap-5 xl:grid-cols-2"><CardSkeleton lines={6} /><CardSkeleton lines={6} /></div></>
      ) : (
        <>
          <StatGrid>
            <StatCard label="Revenue" icon={CircleDollarSign} value={<MoneyText value={report.revenue} />} caption={`${sales.data?.length ?? 0} completed sales`} />
            <StatCard label="Gross profit" icon={TrendingUp} value={<MoneyText value={report.gross} />} caption={`${formatPercent(report.revenue > 0 ? (report.gross / report.revenue) * 100 : 0)} margin`} />
            <StatCard label="Expenses" icon={Receipt} value={<MoneyText value={report.expenseTotal} />} caption={`${expenses.data?.length ?? 0} recorded`} />
            <StatCard label={report.net < 0 ? 'Net loss' : 'Net profit'} icon={Wallet} variant="highlight" value={<MoneyText value={report.net} />} caption={`${formatPercent(report.revenue > 0 ? (report.net / report.revenue) * 100 : 0)} of revenue`} />
          </StatGrid>
          {!hasData ? (
            <div className="rounded-2xl border border-card-border bg-card">
              <EmptyState icon={TrendingUp} title="Nothing to report for these dates" description="Record a sale or an expense, or pick a longer period, and your profit will be worked out here." action={<Button asChild><Link to={paths.newSale}>Record a sale</Link></Button>} />
            </div>
          ) : (
            <div className="grid gap-5 xl:grid-cols-2">
              <ReportCard title="Statement" caption={text}>
                <ReportRow label="Revenue" hint="Sales after discounts, before tax" value={report.revenue} />
                <ReportRow label="Cost of goods sold" value={report.cogs} negative />
                <ReportRow label="Gross profit" value={report.gross} tone="total" />
                <ReportRow label="Expenses" value={report.expenseTotal} negative />
                {report.categories.map((c) => <ReportRow key={c.name} label={c.name} value={c.amount} tone="sub" />)}
                <ReportRow label={report.net < 0 ? 'Net loss' : 'Net profit'} value={report.net} tone="total" />
              </ReportCard>
              <ReportCard title="Net profit over time" caption="Sales less cost of goods and expenses, for each day or month">
                <div className="h-[300px] min-w-0">{chart.length > 0 && <NetProfitChart data={chart} />}</div>
              </ReportCard>
            </div>
          )}
        </>
      )}
    </div>
  )
}
