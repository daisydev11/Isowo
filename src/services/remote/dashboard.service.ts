import type { DashboardSummary, DateRange, PeriodKey, PersonalSummary } from '@/types'
import { resolvePeriod } from '@/utils/date'
import { formatDayMonth } from '@/utils/format'
import { ctx } from './context'
import { opt, rpc } from './core'
import type { N } from './rows'

interface Figures { net_revenue: N; gross_profit: N; transactions: number; avg_sale: N }
interface SummaryJson extends Figures {
  previous: Figures | null
  trend: { date: string; revenue: N; transactions: number }[]
  revenue_mix: { services: N; products: N; services_pct: N; products_pct: N }
  business_size: { customers: number; staff: number; catalogue: number; products: number; services: number }
  stock_alerts: { out: number; low: number; items: { product_id: string; variant_id: string | null; name: string; reorder_level: number; left_count: number; level: 'low' | 'out' }[] }
  top_items: { product_id: string; name: string; quantity: number; revenue: N }[]
  top_customers: { customer_id: string; name: string; visits: number; spend: N }[]
}

const figures = (f: Figures) => ({ netRevenue: Number(f.net_revenue), grossProfit: Number(f.gross_profit), transactions: f.transactions, avgSale: Number(f.avg_sale) })

/** The app works out the dates for "today", "this month" and so on; the database adds up the range it is given. */
export async function getDashboardSummary(period: PeriodKey, custom?: DateRange): Promise<DashboardSummary> {
  const { businessId, storeId } = await ctx()
  const { range, compare } = resolvePeriod(period, custom)
  const s = await rpc<SummaryJson>('get_dashboard_summary', { p_business_id: businessId, p_store_id: storeId, p_from: range.from, p_to: range.to, p_compare_from: compare?.from ?? null, p_compare_to: compare?.to ?? null })
  return {
    period, range, compareRange: compare, ...figures(s), previous: s.previous ? figures(s.previous) : null,
    trend: (s.trend ?? []).map((t) => ({ date: t.date, label: formatDayMonth(`${t.date}T12:00:00`), revenue: Number(t.revenue), transactions: t.transactions })),
    revenueMix: { services: Number(s.revenue_mix.services), products: Number(s.revenue_mix.products), servicesPct: Number(s.revenue_mix.services_pct), productsPct: Number(s.revenue_mix.products_pct) },
    businessSize: s.business_size,
    stockAlerts: { out: s.stock_alerts.out, low: s.stock_alerts.low, items: (s.stock_alerts.items ?? []).map((i) => ({ productId: i.product_id, variantId: opt(i.variant_id), name: i.name, reorderLevel: i.reorder_level, left: i.left_count, level: i.level })) },
    topItems: (s.top_items ?? []).map((i) => ({ productId: i.product_id, name: i.name, quantity: i.quantity, revenue: Number(i.revenue) })),
    topCustomers: (s.top_customers ?? []).map((c) => ({ customerId: c.customer_id, name: c.name, visits: c.visits, spend: Number(c.spend) })),
  }
}

/** The Personal tab: the signed-in person's own pay and achievements. */
export async function getPersonalSummary(): Promise<PersonalSummary> {
  const { businessId, userName } = await ctx()
  const s = await rpc<{ full_name: string | null; open_period: { period_start: string; period_end: string } | null; last_paid_at: string | null; points: number; badges: string[]; verified: boolean }>('get_personal_summary', { p_business_id: businessId })
  return {
    fullName: s.full_name ?? userName,
    openPeriodLabel: s.open_period ? `${formatDayMonth(`${s.open_period.period_start}T12:00:00`)} to ${formatDayMonth(`${s.open_period.period_end}T12:00:00`)}` : null,
    lastPaidAt: s.last_paid_at, points: s.points ?? 0, badges: s.badges ?? [], verified: s.verified,
  }
}
