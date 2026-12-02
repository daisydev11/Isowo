import { Coins, ReceiptText } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ErrorState, MoneyText, StatCard, StatGrid } from '@/components/shared'
import { SegmentedControl } from '@/components/ui/segmented'
import { Skeleton } from '@/components/ui/skeleton'
import { useTaxCollected } from '@/hooks/queries'
import type { PeriodKey } from '@/types'
import { resolvePeriod } from '@/utils/date'
import { formatDate } from '@/utils/format'
import { percentText } from './TaxRatesList'

const PERIODS: { value: PeriodKey; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
  { value: 'all', label: 'All time' },
]

/** Tax taken on completed sales in this store, for the chosen period, by rate. */
export function TaxCollectedPanel({ storeName }: { storeName: string }) {
  const [period, setPeriod] = useState<PeriodKey>('month')
  const range = useMemo(() => (period === 'all' ? undefined : resolvePeriod(period).range), [period])
  const collected = useTaxCollected(range)
  const rows = collected.data ?? []
  const total = rows.reduce((sum, row) => sum + row.collected, 0)
  // A sale carries one line per rate, so the busiest rate gives the number of taxed sales.
  const taxedSales = rows.reduce((most, row) => Math.max(most, row.sales), 0)
  const caption = range ? `${formatDate(range.from)} to ${formatDate(range.to)}` : 'Since your first sale'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Tax taken on completed sales in {storeName}.</p>
        <div className="scrollbar-thin max-w-full overflow-x-auto">
          <SegmentedControl aria-label="Period" value={period} onValueChange={setPeriod} options={PERIODS} />
        </div>
      </div>
      <StatGrid columns={2}>
        <StatCard label="Tax collected" icon={Coins} loading={collected.isLoading} value={<MoneyText value={total} />} caption={caption} className="bg-background" />
        <StatCard label="Taxed sales" icon={ReceiptText} loading={collected.isLoading} value={taxedSales} caption="Completed sales that carried tax" className="bg-background" />
      </StatGrid>
      {collected.isLoading ? (
        <div className="space-y-3 rounded-xl border border-card-border bg-background p-5">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-5 w-full" />)}</div>
      ) : collected.error ? (
        <div className="rounded-xl border border-card-border bg-background"><ErrorState onRetry={() => void collected.refetch()} /></div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl bg-muted/60 px-6 py-12 text-center">
          <h3 className="text-base font-semibold">No tax collected in this period</h3>
          <p className="mx-auto mt-1.5 max-w-md text-[15px] text-muted-foreground">Once a sale is completed with an active rate, the amount shows up here, split by rate.</p>
        </div>
      ) : (
        <div className="scrollbar-thin overflow-x-auto rounded-xl border border-card-border bg-background">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead>
              <tr className="bg-muted/50 text-[13px] font-semibold">
                <th scope="col" className="px-5 py-3">Rate</th>
                <th scope="col" className="px-4 py-3">Percentage</th>
                <th scope="col" className="px-4 py-3 text-right">Sales</th>
                <th scope="col" className="px-5 py-3 text-right">Collected</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.taxRateId} className="border-t border-border">
                  <td className="px-5 py-3.5 font-semibold">{row.name}</td>
                  <td className="tabular px-4 py-3.5">{percentText(row.rate)}</td>
                  <td className="tabular px-4 py-3.5 text-right">{row.sales}</td>
                  <td className="px-5 py-3.5 text-right font-semibold"><MoneyText value={row.collected} /></td>
                </tr>
              ))}
              <tr className="border-t border-border bg-muted/40 font-semibold">
                <td className="px-5 py-3.5" colSpan={3}>Total</td>
                <td className="px-5 py-3.5 text-right"><MoneyText value={total} /></td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
