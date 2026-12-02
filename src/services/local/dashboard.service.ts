import type { DashboardSummary, DateRange, PeriodKey, PersonalSummary, Sale, StockAlertItem, TopCustomer, TopItem, TrendPoint } from '@/types'
import { dayKey, eachDay, inRange, resolvePeriod } from '@/utils/date'
import { formatDayMonth } from '@/utils/format'
import { levelFor } from '@/utils/stock'
import { readDb, respond } from './db'
import { requireSession } from './session'

function figures(sales: Sale[]) {
  const netRevenue = sales.reduce((sum, s) => sum + s.total - s.taxLines.reduce((t, l) => t + l.amount, 0), 0)
  const cost = sales.reduce((sum, s) => sum + s.costTotal, 0)
  return { netRevenue, grossProfit: netRevenue - cost, transactions: sales.length, avgSale: sales.length ? netRevenue / sales.length : 0 }
}

function trendFor(sales: Sale[], range: DateRange): TrendPoint[] {
  if (sales.length === 0) return []
  const first = sales.reduce((min, s) => (s.createdAt < min ? s.createdAt : min), sales[0].createdAt)
  // "All time" starts at the first sale rather than the year 2000.
  const from = new Date(range.from) < new Date(first) ? first : range.from
  const byDay = new Map<string, { revenue: number; transactions: number }>()
  for (const s of sales) {
    const key = dayKey(s.createdAt)
    const day = byDay.get(key) ?? { revenue: 0, transactions: 0 }
    day.revenue += s.total
    day.transactions += 1
    byDay.set(key, day)
  }
  return eachDay({ from, to: range.to }).map((d) => {
    const key = dayKey(d)
    const day = byDay.get(key)
    return { date: key, label: formatDayMonth(d), revenue: day?.revenue ?? 0, transactions: day?.transactions ?? 0 }
  })
}

export async function getDashboardSummary(period: PeriodKey, custom?: DateRange): Promise<DashboardSummary> {
  const { businessId, storeId } = requireSession()
  const db = readDb()
  const { range, compare } = resolvePeriod(period, custom)
  const storeSales = db.sales.filter((s) => s.businessId === businessId && s.storeId === storeId && s.status === 'completed')
  const sales = storeSales.filter((s) => inRange(s.createdAt, range))

  let services = 0
  let products = 0
  const items = new Map<string, TopItem>()
  const customers = new Map<string, TopCustomer>()
  for (const sale of sales) {
    for (const item of sale.items) {
      if (item.type === 'service') services += item.lineTotal
      else products += item.lineTotal
      const row = items.get(item.productId) ?? { productId: item.productId, name: item.name, quantity: 0, revenue: 0 }
      row.quantity += item.quantity
      row.revenue += item.lineTotal
      items.set(item.productId, row)
    }
    const customer = customers.get(sale.customerId) ?? { customerId: sale.customerId, name: sale.customerName, visits: 0, spend: 0 }
    customer.visits += 1
    customer.spend += sale.total
    customers.set(sale.customerId, customer)
  }
  const mixTotal = services + products
  const walkInId = db.customers.find((c) => c.businessId === businessId && c.isWalkIn)?.id

  const catalogue = db.products.filter((p) => p.businessId === businessId && p.storeId === storeId && p.status === 'active')
  const alerts: StockAlertItem[] = []
  for (const p of catalogue.filter((x) => x.type === 'product')) {
    const lines = p.variants.length > 0 ? p.variants.map((v) => ({ variantId: v.id as string | undefined, name: `${p.name} - ${v.name}`, left: v.stock })) : [{ variantId: undefined, name: p.name, left: p.quantity }]
    for (const line of lines) {
      const level = levelFor(line.left, p.reorderLevel)
      if (level !== 'ok') alerts.push({ productId: p.id, variantId: line.variantId, name: line.name, reorderLevel: p.reorderLevel, left: line.left, level })
    }
  }
  alerts.sort((a, b) => a.left - b.left)

  return respond({
    period,
    range,
    compareRange: compare,
    ...figures(sales),
    previous: compare ? figures(storeSales.filter((s) => inRange(s.createdAt, compare))) : null,
    trend: trendFor(sales, range),
    revenueMix: {
      services,
      products,
      servicesPct: mixTotal ? Math.round((services / mixTotal) * 100) : 0,
      productsPct: mixTotal ? Math.round((products / mixTotal) * 100) : 0,
    },
    businessSize: {
      customers: db.customers.filter((c) => c.businessId === businessId && !c.archived && !c.isWalkIn).length,
      staff: db.staff.filter((s) => s.businessId === businessId && s.accountStatus !== 'deactivated').length,
      catalogue: catalogue.length,
      products: catalogue.filter((p) => p.type === 'product').length,
      services: catalogue.filter((p) => p.type === 'service').length,
    },
    stockAlerts: { out: alerts.filter((a) => a.level === 'out').length, low: alerts.filter((a) => a.level === 'low').length, items: alerts },
    topItems: Array.from(items.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 5),
    topCustomers: Array.from(customers.values()).filter((c) => c.customerId !== walkInId).sort((a, b) => b.spend - a.spend).slice(0, 5),
  })
}

/** The Personal tab: the signed-in person's own pay and achievements. */
export async function getPersonalSummary(): Promise<PersonalSummary> {
  const { businessId, userId } = requireSession()
  const db = readDb()
  const user = db.users.find((u) => u.id === userId)
  const staff = db.staff.find((s) => s.businessId === businessId && s.userId === userId)
  const slips = staff ? db.payslips.filter((p) => p.staffId === staff.id) : []
  const open = slips.find((p) => p.status === 'pending')
  const lastPaid = slips.filter((p) => p.paidAt).sort((a, b) => (b.paidAt ?? '').localeCompare(a.paidAt ?? ''))[0]
  const billed = db.sales.filter((s) => s.businessId === businessId && s.billedById === userId && s.status === 'completed').length
  const badges = [billed >= 1 ? 'First sale' : null, billed >= 25 ? '25 sales' : null, billed >= 100 ? '100 sales' : null].filter((b): b is string => b !== null)
  return respond({
    fullName: user?.fullName ?? '',
    openPeriodLabel: open ? `${formatDayMonth(open.periodStart)} to ${formatDayMonth(open.periodEnd)}` : null,
    lastPaidAt: lastPaid?.paidAt ?? null,
    points: billed * 10,
    badges,
    verified: Boolean(user),
  })
}
