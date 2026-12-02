import type { CartLineInput, ID, PaymentMethod } from '@/types'
import { addDays, dayKey } from '@/utils/date'
import { newId } from '@/utils/id'
import { appendActivity } from './activity.service'
import { insertCustomer } from './customers.service'
import { nowIso, readDb, respond, ServiceError, writeDb, type Database } from './db'
import { insertExpense } from './expenses.service'
import { insertPartner } from './partners.service'
import { insertPayslip } from './payroll.service'
import { insertProduct } from './products.service'
import { insertPromotion } from './promotions.service'
import { recordSale } from './sales.core'
import { SAMPLE_CUSTOMERS, SAMPLE_EXPENSES, SAMPLE_PRODUCTS, SAMPLE_STAFF } from './sampleData.content'
import { requireSession } from './session'
import { insertStaff } from './staff.service'

export interface SampleDataResult {
  items: number
  customers: number
  staff: number
  sales: number
  expenses: number
}

/** Small seeded generator so the sample history looks the same on every load. */
function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

function addSales(db: Database, ctx: { businessId: ID; storeId: ID }, productIds: ID[], customerIds: ID[], billers: { id: ID; name: string }[]): number {
  const random = seeded(20261202)
  const pick = <T,>(list: T[]): T => list[Math.floor(random() * list.length)]
  const methods: PaymentMethod[] = ['cash', 'transfer', 'pos', 'card']
  let count = 0
  for (let daysAgo = 29; daysAgo >= 0; daysAgo--) {
    const salesToday = 1 + Math.floor(random() * 4)
    for (let n = 0; n < salesToday; n++) {
      const when = addDays(new Date(), -daysAgo)
      when.setHours(9 + Math.floor(random() * 9), Math.floor(random() * 60), 0, 0)
      if (when > new Date()) when.setTime(Date.now() - 60_000 * (n + 1))
      const lines: CartLineInput[] = []
      const lineCount = 1 + Math.floor(random() * 3)
      for (let i = 0; i < lineCount; i++) {
        const product = db.products.find((p) => p.id === pick(productIds))
        if (!product || lines.some((l) => l.productId === product.id)) continue
        const variant = product.variants.length > 0 ? pick(product.variants) : undefined
        lines.push({ productId: product.id, variantId: variant?.id, quantity: 1 + Math.floor(random() * 2) })
      }
      if (lines.length === 0) continue
      const named = random() > 0.45
      const biller = pick(billers)
      const sale = recordSale(db, { ...ctx, billedById: biller.id, billedByName: biller.name, enforceStock: false }, {
        items: lines,
        customerId: named ? pick(customerIds) : undefined,
        discount: random() > 0.85 ? { type: 'percent', value: 10 } : null,
        paymentMethod: pick(methods),
        amountPaid: Number.MAX_SAFE_INTEGER,
        createdAt: when.toISOString(),
      })
      // A few named customers still owe part of their bill.
      if (named && random() > 0.88) {
        const paid = Math.round(sale.total / 2)
        sale.amountPaid = paid
        sale.balance = sale.total - paid
        sale.paymentStatus = 'partial'
        sale.payments = [{ id: newId(), method: 'cash', amount: paid, paidAt: sale.createdAt }]
      }
      count += 1
    }
  }
  return count
}

export async function hasSampleData(): Promise<boolean> {
  const { businessId } = requireSession()
  return respond(Boolean(readDb().settings.find((s) => s.businessId === businessId)?.sampleDataLoadedAt))
}

/**
 * Settings → "Load sample data". Adds about 12 items, 8 customers, 4 staff,
 * 30 days of sales and some expenses to the current business so charts and
 * tables can be reviewed. Stock levels are restored after the history is
 * written, so the catalogue still shows healthy, low and out-of-stock items.
 */
export async function loadSampleData(): Promise<SampleDataResult> {
  const { businessId, storeId, userId } = requireSession()
  const result = writeDb((db) => {
    const settings = db.settings.find((s) => s.businessId === businessId)
    if (settings?.sampleDataLoadedAt) throw new ServiceError('Sample data has already been loaded for this business.', 'conflict')
    const owner = db.users.find((u) => u.id === userId)

    const products = SAMPLE_PRODUCTS.map((input) => insertProduct(db, businessId, storeId, input))
    const stockSnapshot = products.map((p) => ({ id: p.id, quantity: p.quantity, variants: p.variants.map((v) => v.stock) }))
    const customers = SAMPLE_CUSTOMERS.map((input, i) => insertCustomer(db, businessId, input, addDays(new Date(), -(40 - i * 5)).toISOString()))
    const staff = SAMPLE_STAFF.map((input) => insertStaff(db, businessId, storeId, input))
    insertPartner(db, businessId, { name: 'Balogun Textile Traders', kind: 'supplier', contactName: 'Mr Adewale', phone: '+234 803 555 0310' })
    insertPartner(db, businessId, { name: 'Swift Parcel Riders', kind: 'vendor', contactName: 'Blessing', phone: '+234 806 555 0321' })
    insertPromotion(db, businessId, { name: 'Month-end 10% off', code: 'MONTHEND10', type: 'percent', value: 10 })

    const billers = [{ id: userId, name: owner?.fullName ?? 'Owner' }, ...staff.slice(0, 2).map((s) => ({ id: s.id, name: s.fullName }))]
    const sales = addSales(db, { businessId, storeId }, products.map((p) => p.id), customers.map((c) => c.id), billers)
    for (const snap of stockSnapshot) {
      const product = db.products.find((p) => p.id === snap.id)
      if (!product) continue
      product.quantity = snap.quantity
      product.variants.forEach((v, i) => (v.stock = snap.variants[i] ?? v.stock))
    }

    const categories = db.expenseCategories.filter((c) => c.businessId === businessId)
    const expenses = SAMPLE_EXPENSES.map((e) =>
      insertExpense(db, businessId, storeId, userId, {
        description: e.description, amount: e.amount, paymentMethod: e.method, date: dayKey(addDays(new Date(), -e.daysAgo)),
        categoryId: (categories.find((c) => c.name === e.category) ?? categories[0]).id,
      }),
    )

    const me = db.staff.find((s) => s.businessId === businessId && s.userId === userId)
    if (me) {
      const now = new Date()
      for (let back = 3; back >= 1; back--) {
        const start = new Date(now.getFullYear(), now.getMonth() - back, 1)
        const end = new Date(now.getFullYear(), now.getMonth() - back + 1, 0)
        insertPayslip(db, businessId, { staffId: me.id, periodStart: start.toISOString(), periodEnd: end.toISOString(), baseSalary: 250000, commission: 18000 + back * 3500, transportAllowance: 20000, deductions: 12500, paid: true })
      }
    }

    if (settings) settings.sampleDataLoadedAt = nowIso()
    appendActivity(db, { action: 'IMPORT', resourceType: 'Sample Data', summary: `Loaded sample data: ${products.length} items, ${customers.length} customers, ${sales} sales` })
    return { items: products.length, customers: customers.length, staff: staff.length, sales, expenses: expenses.length }
  })
  return respond(result, 500)
}
