import { Info, Landmark, Scale, Settings2, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CardSkeleton, ErrorState, MoneyText, PageHeader, StatCard, StatCardsSkeleton, StatGrid } from '@/components/shared'
import { ReportCard, ReportRow } from '@/components/tools/ReportCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useExpenses, useInventorySummary, usePayslips, useSales, useSettings } from '@/hooks/queries'
import { paths } from '@/navigation/paths'
import { formatDate } from '@/utils/format'

const sum = (values: number[]) => values.reduce((total, v) => total + v, 0)

export default function BalanceSheetTool() {
  const sales = useSales({ status: 'completed' })
  const expenses = useExpenses()
  const stock = useInventorySummary()
  const settings = useSettings()
  const payslips = usePayslips()
  const queries = [sales, expenses, stock, settings, payslips]
  const loading = queries.some((q) => q.isLoading)
  const error = queries.find((q) => q.error)?.error

  const entries = settings.data?.capitalAssets ?? []
  const capital = sum(entries.filter((e) => e.kind === 'capital').map((e) => e.amount))
  const equipment = sum(entries.filter((e) => e.kind === 'asset').map((e) => e.amount))
  const received = sum((sales.data ?? []).map((s) => s.amountPaid))
  const spent = sum((expenses.data ?? []).map((e) => e.amount))
  const wagesPaid = sum((payslips.data ?? []).filter((p) => p.status === 'paid').map((p) => p.netPay))
  const cash = received + capital - spent - wagesPaid
  const stockAtCost = stock.data?.totalCostValue ?? 0
  const owedByCustomers = sum((sales.data ?? []).map((s) => s.balance))
  const totalAssets = cash + stockAtCost + owedByCustomers + equipment

  const taxHeld = sum((sales.data ?? []).map((s) => s.taxAmount))
  const wagesDue = sum((payslips.data ?? []).filter((p) => p.status === 'pending').map((p) => p.netPay))
  const totalLiabilities = taxHeld + wagesDue
  const equity = totalAssets - totalLiabilities

  return (
    <div className="space-y-5">
      <PageHeader
        title="Balance Sheet"
        help="A snapshot of what the business owns, what it owes and what is left for the owner, worked out from the records in Isowo."
        badge={<Badge variant="warning" shape="pill">Estimate</Badge>}
        subtitle={<span className="tabular">As at {formatDate(new Date())}</span>}
        actions={<Button variant="outline" asChild><Link to={paths.settingsPage.capitalAssets}><Settings2 /> Capital and assets</Link></Button>}
      />
      <div className="flex items-start gap-3 rounded-xl border border-card-border bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-[18px] shrink-0" />
        <p>This is an estimate built only from what has been recorded here: sales, expenses, payslips, stock and the capital and assets in Settings. Bank loans, supplier debts and money kept outside Isowo are not included, so treat it as a guide and not a statement for your accountant.</p>
      </div>
      {error ? (
        <ErrorState onRetry={() => queries.forEach((q) => void q.refetch())} />
      ) : loading ? (
        <><StatCardsSkeleton count={3} /><div className="grid gap-5 xl:grid-cols-2"><CardSkeleton lines={6} /><CardSkeleton lines={6} /></div></>
      ) : (
        <>
          <StatGrid columns={3}>
            <StatCard label="Total assets" icon={Wallet} value={<MoneyText value={totalAssets} />} caption="What the business owns" />
            <StatCard label="Total liabilities" icon={Landmark} value={<MoneyText value={totalLiabilities} />} caption="What it owes" />
            <StatCard label="Owner's equity" icon={Scale} variant="highlight" value={<MoneyText value={equity} />} caption="Assets less liabilities" />
          </StatGrid>
          <div className="grid items-start gap-5 xl:grid-cols-2">
            <ReportCard title="Assets" caption="Selected store, plus business-wide capital and assets">
              <ReportRow label="Cash (estimate)" hint="Money received from sales plus capital put in, less expenses and wages paid" value={cash} />
              <ReportRow label="Stock at cost" hint="What your current stock cost you to buy" value={stockAtCost} />
              <ReportRow label="Owed by customers" hint={<Link className="text-primary hover:underline" to={paths.tool('credit-sales')}>Open Credit Sales</Link>} value={owedByCustomers} />
              <ReportRow label="Equipment and other assets" hint={equipment === 0 ? 'None recorded in Settings yet' : `${entries.filter((e) => e.kind === 'asset').length} recorded in Settings`} value={equipment} />
              <ReportRow label="Total assets" value={totalAssets} tone="total" />
            </ReportCard>
            <div className="space-y-5">
              <ReportCard title="Liabilities">
                <ReportRow label="Tax collected, not yet remitted" hint="Tax added at checkout on completed sales" value={taxHeld} />
                <ReportRow label="Wages due" hint="Payslips created but not yet marked paid" value={wagesDue} />
                <ReportRow label="Total liabilities" value={totalLiabilities} tone="total" />
              </ReportCard>
              <ReportCard title="Equity">
                <ReportRow label="Capital put in" hint="From Settings → Capital and assets" value={capital} />
                <ReportRow label="Retained earnings and other" hint="Everything else the business has built up" value={equity - capital} />
                <ReportRow label="Total equity" value={equity} tone="total" />
              </ReportCard>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
