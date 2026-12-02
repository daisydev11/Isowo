import { CircleDollarSign, Receipt, ShoppingBag, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { ErrorState } from '@/components/shared/EmptyState'
import { MaskedNumber, MoneyText } from '@/components/shared/MoneyText'
import { PageHeader } from '@/components/shared/PageHeader'
import { CardSkeleton, StatCardsSkeleton } from '@/components/shared/Skeletons'
import { StatCard, StatGrid } from '@/components/shared/StatCard'
import { useSession } from '@/hooks/useAuth'
import { useDashboardSummary } from '@/hooks/queries'
import type { DateRange, PeriodKey } from '@/types'
import { firstName, formatDate, formatDayMonth, greeting } from '@/utils/format'
import { DashboardControls } from './DashboardControls'
import { GetStartedCard, ReferralBanner } from './GetStartedCard'
import { SalesTrendsCard } from './SalesTrendsCard'
import { RevenueMixCard, StockAlertsCard, TopCustomersCard, TopItemsCard } from './SummaryCards'

const PERIOD_LABELS: Record<PeriodKey, string> = { today: 'Today', '7d': 'Last 7 Days', '30d': 'Last 30 Days', month: 'This Month', year: 'This Year', all: 'All Time', custom: 'Custom Dates' }

function rangeText(range: DateRange): string {
  const sameYear = new Date(range.from).getFullYear() === new Date(range.to).getFullYear()
  return `${sameYear ? formatDayMonth(range.from) : formatDate(range.from)} to ${formatDate(range.to)}`
}

export function BusinessTab() {
  const { user } = useSession()
  const [period, setPeriod] = useState<PeriodKey>('month')
  const [custom, setCustom] = useState<DateRange | undefined>()
  const { data, isLoading, error, refetch } = useDashboardSummary(period, period === 'custom' ? custom : undefined)

  const subtitle = data ? (
    <span className="tabular text-[13px]">
      {period === 'all' ? 'All sales so far' : rangeText(data.range)}
      {data.compareRange && <span className="ml-3 text-muted-foreground/80">vs {formatDayMonth(data.compareRange.from)} to {formatDayMonth(data.compareRange.to)}</span>}
    </span>
  ) : null

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`${greeting()}, ${firstName(user.fullName)}`}
        title="Dashboard"
        help="Your sales, profit and stock for the dates you choose. Use Show or Hide to mask amounts when others can see your screen."
        subtitle={subtitle}
        actions={<DashboardControls period={period} custom={custom} onPeriodChange={(next, range) => { setPeriod(next); if (range) setCustom(range) }} />}
        className="xl:flex-row xl:items-end lg:flex-col lg:items-start"
      />
      <GetStartedCard />
      <ReferralBanner />
      {error ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : isLoading || !data ? (
        <>
          <StatCardsSkeleton />
          <div className="grid gap-5 xl:grid-cols-3"><CardSkeleton lines={6} className="xl:col-span-2" /><CardSkeleton lines={6} /></div>
        </>
      ) : (
        <>
          <StatGrid>
            <StatCard label="Net revenue" icon={CircleDollarSign} value={<MoneyText value={data.netRevenue} maskable />} />
            <StatCard label="Gross profit" icon={TrendingUp} value={<MoneyText value={data.grossProfit} maskable />} />
            <StatCard label="Transactions" icon={Receipt} value={<MaskedNumber value={data.transactions} />} />
            <StatCard label="Avg. sale" icon={ShoppingBag} value={<MoneyText value={data.avgSale} maskable />} />
          </StatGrid>
          <div className="grid gap-5 xl:grid-cols-3">
            <div className="min-w-0 xl:col-span-2"><SalesTrendsCard data={data.trend} periodLabel={PERIOD_LABELS[period]} /></div>
            <RevenueMixCard mix={data.revenueMix} size={data.businessSize} />
          </div>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            <StockAlertsCard alerts={data.stockAlerts} />
            <TopItemsCard items={data.topItems} />
            <TopCustomersCard customers={data.topCustomers} />
          </div>
        </>
      )}
    </div>
  )
}
