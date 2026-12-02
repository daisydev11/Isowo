import type { CompleteSaleInput, DateRange, ID, PaymentMethod, PaymentStatus, Sale, SaleStatus, SaleTotals, TransactionsSummary } from '@/types'
import { inRange } from '@/utils/date'
import { formatMoney } from '@/utils/format'
import { newId } from '@/utils/id'
import { appendActivity } from './activity.service'
import { nowIso, readDb, respond, ServiceError, writeDb, type Database } from './db'
import { buildItems, moveStock, paymentStatusFor, recordSale, totalsFor } from './sales.core'
import { requireSession } from './session'

export interface SalesQuery {
  range?: DateRange
  status?: SaleStatus
  paymentStatus?: PaymentStatus
  customerId?: ID
  allStores?: boolean
}

function scoped(db: Database, query: SalesQuery): Sale[] {
  const { businessId, storeId } = requireSession()
  return db.sales
    .filter((s) => s.businessId === businessId && (query.allStores || s.storeId === storeId))
    .filter((s) => (query.range ? inRange(s.createdAt, query.range) : true))
    .filter((s) => (query.status ? s.status === query.status : true))
    .filter((s) => (query.paymentStatus ? s.paymentStatus === query.paymentStatus : true))
    .filter((s) => (query.customerId ? s.customerId === query.customerId : true))
}

export async function listSales(query: SalesQuery = {}): Promise<Sale[]> {
  return respond(scoped(readDb(), query).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
}

export async function getSale(id: ID): Promise<Sale | null> {
  const { businessId } = requireSession()
  return respond(readDb().sales.find((s) => s.id === id && s.businessId === businessId) ?? null)
}

export async function getTransactionsSummary(query: SalesQuery = {}): Promise<TransactionsSummary> {
  const rows = scoped(readDb(), query)
  const completed = rows.filter((s) => s.status === 'completed')
  const returned = rows.filter((s) => s.status === 'returned')
  const net = completed.reduce((sum, s) => sum + s.total, 0)
  const returnsValue = returned.reduce((sum, s) => sum + s.total, 0)
  return respond({
    transactionValue: net,
    grossValue: net + returnsValue,
    returnsValue,
    completedSales: completed.length,
    avgSaleNet: completed.length ? net / completed.length : 0,
  })
}

/** Works out what the cart will cost before the sale is completed. Changes nothing. */
export async function previewSaleTotals(input: Pick<CompleteSaleInput, 'items' | 'discount' | 'promotionId'>): Promise<SaleTotals> {
  const { businessId, storeId } = requireSession()
  const db = readDb()
  if (input.items.length === 0) return respond({ subtotal: 0, discountAmount: 0, taxLines: [], taxAmount: 0, total: 0, costTotal: 0 }, 0)
  const items = buildItems(db, businessId, input.items)
  const promotion = input.promotionId ? db.promotions.find((p) => p.id === input.promotionId && p.businessId === businessId) : undefined
  const taxRates = db.taxRates.filter((t) => t.businessId === businessId && t.storeId === storeId)
  return respond(totalsFor(items, input.discount, promotion, taxRates), 0)
}

/**
 * Completes a sale: prices the cart, applies discount and tax, records the
 * payment and its status, takes sold products out of stock and writes the
 * Activity Log entry.
 */
export async function completeSale(input: CompleteSaleInput): Promise<Sale> {
  const { businessId, storeId, userId } = requireSession()
  return respond(
    writeDb((db) => {
      const user = db.users.find((u) => u.id === userId)
      const sale = recordSale(db, { businessId, storeId, billedById: userId, billedByName: user?.fullName ?? 'Unknown', enforceStock: true }, input)
      appendActivity(db, {
        action: 'SALE', resourceType: 'Sale', resourceId: sale.id,
        summary: `Sale ${sale.receiptNo} to ${sale.customerName} for ${formatMoney(sale.total)}`,
        details: { receiptNo: sale.receiptNo, total: sale.total, items: sale.items.length, paymentStatus: sale.paymentStatus },
      })
      return sale
    }),
    300,
  )
}

/** Takes a later payment against a sale that still has a balance. */
export async function recordPayment(saleId: ID, payment: { method: PaymentMethod; amount: number; reference?: string }): Promise<Sale> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const sale = db.sales.find((s) => s.id === saleId && s.businessId === businessId)
      if (!sale) throw new ServiceError('Sale not found.', 'not_found')
      if (sale.status !== 'completed') throw new ServiceError('This sale is no longer open.')
      const amount = Math.min(Math.max(payment.amount, 0), sale.balance)
      if (amount <= 0) throw new ServiceError('Enter an amount above zero.')
      sale.payments.push({ id: newId(), method: payment.method, amount, paidAt: nowIso(), reference: payment.reference })
      sale.amountPaid += amount
      sale.balance = Math.max(0, sale.total - sale.amountPaid)
      sale.paymentStatus = paymentStatusFor(sale.total, sale.amountPaid)
      sale.updatedAt = nowIso()
      appendActivity(db, { action: 'UPDATE', resourceType: 'Sale', resourceId: sale.id, summary: `Payment of ${formatMoney(amount)} on ${sale.receiptNo}` })
      return sale
    }),
  )
}

async function closeSale(saleId: ID, status: 'voided' | 'returned'): Promise<Sale> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const sale = db.sales.find((s) => s.id === saleId && s.businessId === businessId)
      if (!sale) throw new ServiceError('Sale not found.', 'not_found')
      if (sale.status !== 'completed') throw new ServiceError('This sale has already been voided or returned.')
      moveStock(db, sale.items, -1, false)
      sale.status = status
      sale.updatedAt = nowIso()
      appendActivity(db, { action: 'UPDATE', resourceType: 'Sale', resourceId: sale.id, summary: `${status === 'voided' ? 'Voided' : 'Returned'} sale ${sale.receiptNo}` })
      return sale
    }),
  )
}

/** Cancels a sale and puts its products back in stock. */
export const voidSale = (saleId: ID) => closeSale(saleId, 'voided')
/** Marks a sale as fully returned and puts its products back in stock. */
export const returnSale = (saleId: ID) => closeSale(saleId, 'returned')
