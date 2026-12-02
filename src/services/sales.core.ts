/** Internal sale maths and record building, shared by the sales service and the sample data loader. */
import type { CompleteSaleInput, Discount, ID, PaymentStatus, Promotion, Sale, SaleItem, SaleTotals, TaxLine, TaxRate } from '@/types'
import { newId } from '@/utils/id'
import { variantCost, variantPrice } from '@/utils/stock'
import { nextCounter, nowIso, ServiceError, type Database } from './db'

const round2 = (n: number) => Math.round(n * 100) / 100

export function discountValue(subtotal: number, discount: Discount | null | undefined): number {
  if (!discount || discount.value <= 0) return 0
  const raw = discount.type === 'percent' ? (subtotal * Math.min(discount.value, 100)) / 100 : discount.value
  return round2(Math.min(raw, subtotal))
}

export function promotionIsLive(promotion: Promotion, at = new Date()): boolean {
  if (!promotion.active || promotion.archived) return false
  if (promotion.startsAt && new Date(promotion.startsAt) > at) return false
  if (promotion.endsAt && new Date(promotion.endsAt) < at) return false
  return true
}

/** Pure totals: subtotal, discount (manual plus promotion, capped at the subtotal), tax and total. */
export function totalsFor(items: SaleItem[], discount: Discount | null | undefined, promotion: Promotion | undefined, taxRates: TaxRate[]): SaleTotals {
  const subtotal = round2(items.reduce((sum, i) => sum + i.lineTotal, 0))
  const promo = promotion && promotionIsLive(promotion) ? discountValue(subtotal, { type: promotion.type, value: promotion.value }) : 0
  const discountAmount = round2(Math.min(subtotal, discountValue(subtotal, discount) + promo))
  const taxable = subtotal - discountAmount
  let added = 0
  const taxLines: TaxLine[] = taxRates
    .filter((t) => t.active && !t.archived)
    .map((t) => {
      // Inclusive tax is already inside the price; exclusive tax is added on top.
      const amount = round2(t.inclusive ? taxable - taxable / (1 + t.rate / 100) : (taxable * t.rate) / 100)
      if (!t.inclusive) added += amount
      return { taxRateId: t.id, name: t.name, rate: t.rate, amount }
    })
  return {
    subtotal,
    discountAmount,
    taxLines,
    taxAmount: round2(taxLines.reduce((sum, t) => sum + t.amount, 0)),
    total: round2(taxable + added),
    costTotal: round2(items.reduce((sum, i) => sum + i.unitCost * i.quantity, 0)),
  }
}

export function buildItems(db: Database, businessId: ID, input: CompleteSaleInput['items']): SaleItem[] {
  if (input.length === 0) throw new ServiceError('Add at least one item to the cart.')
  return input.map((line) => {
    const product = db.products.find((p) => p.id === line.productId && p.businessId === businessId)
    if (!product) throw new ServiceError('An item in the cart no longer exists.', 'not_found')
    const variant = line.variantId ? product.variants.find((v) => v.id === line.variantId) : undefined
    if (product.variants.length > 0 && !variant) throw new ServiceError(`Choose an option for ${product.name}.`)
    const unitPrice = line.unitPrice ?? variantPrice(product, variant)
    return {
      id: newId(), productId: product.id, variantId: variant?.id, name: product.name, variantName: variant?.name, type: product.type,
      quantity: line.quantity, unitPrice, unitCost: variantCost(product, variant), lineTotal: round2(unitPrice * line.quantity),
    }
  })
}

export function paymentStatusFor(total: number, amountPaid: number): PaymentStatus {
  if (amountPaid >= total) return 'paid'
  return amountPaid > 0 ? 'partial' : 'unpaid'
}

/** Takes sold units out of stock (or puts them back with direction -1, for a void). */
export function moveStock(db: Database, items: SaleItem[], direction: 1 | -1, enforce: boolean): void {
  for (const item of items) {
    if (item.type !== 'product') continue
    const product = db.products.find((p) => p.id === item.productId)
    if (!product) continue
    const variant = item.variantId ? product.variants.find((v) => v.id === item.variantId) : undefined
    const available = variant ? variant.stock : product.quantity
    if (enforce && direction === 1 && item.quantity > available) {
      throw new ServiceError(`Only ${available} left of ${item.name}${item.variantName ? ` (${item.variantName})` : ''}.`, 'insufficient_stock')
    }
    const next = Math.max(0, available - direction * item.quantity)
    if (variant) variant.stock = next
    else product.quantity = next
    product.updatedAt = nowIso()
  }
}

export interface RecordSaleContext {
  businessId: ID
  storeId: ID
  billedById: ID
  billedByName: string
  /** Sample data skips the stock check so history never fails to load. */
  enforceStock: boolean
}

export function recordSale(db: Database, ctx: RecordSaleContext, input: CompleteSaleInput): Sale {
  const items = buildItems(db, ctx.businessId, input.items)
  const walkIn = db.customers.find((c) => c.businessId === ctx.businessId && c.isWalkIn)
  const customer = db.customers.find((c) => c.id === (input.customerId ?? walkIn?.id) && c.businessId === ctx.businessId) ?? walkIn
  if (!customer) throw new ServiceError('Choose a customer for this sale.')
  const promotion = input.promotionId ? db.promotions.find((p) => p.id === input.promotionId && p.businessId === ctx.businessId) : undefined
  const taxRates = db.taxRates.filter((t) => t.businessId === ctx.businessId && t.storeId === ctx.storeId)
  const totals = totalsFor(items, input.discount, promotion, taxRates)

  const amountPaid = input.paymentMethod === 'credit' ? 0 : round2(Math.min(Math.max(input.amountPaid, 0), totals.total))
  if (customer.isWalkIn && amountPaid < totals.total) throw new ServiceError('Save the customer first to sell on credit or take part payment.')
  moveStock(db, items, 1, ctx.enforceStock)

  const createdAt = input.createdAt ?? nowIso()
  const sale: Sale = {
    id: newId(), businessId: ctx.businessId, storeId: ctx.storeId,
    receiptNo: `RCP-${String(nextCounter(db, `receipt:${ctx.businessId}`)).padStart(6, '0')}`,
    customerId: customer.id, customerName: customer.name, items,
    subtotal: totals.subtotal, discount: input.discount ?? null, discountAmount: totals.discountAmount, promotionId: promotion?.id,
    taxLines: totals.taxLines, taxAmount: totals.taxAmount, total: totals.total, costTotal: totals.costTotal,
    amountPaid, balance: round2(totals.total - amountPaid), paymentStatus: paymentStatusFor(totals.total, amountPaid),
    payments: amountPaid > 0 ? [{ id: newId(), method: input.paymentMethod, amount: amountPaid, paidAt: createdAt }] : [],
    status: 'completed', billedById: ctx.billedById, billedByName: ctx.billedByName, note: input.note, createdAt, updatedAt: createdAt,
  }
  db.sales.push(sale)
  return sale
}
