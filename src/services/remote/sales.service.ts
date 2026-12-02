import type { CompleteSaleInput, ID, PaymentMethod, RegisterShift, Sale, SaleDraft, SaleDraftInput, SaleTotals, TransactionsSummary } from '@/types'
import { newId } from '@/utils/id'
import type { SalesQuery } from '../local/sales.service'
import { ctx } from './context'
import { db, rpc, run, runOne } from './core'
import { sendDailyEmail, sendEmail } from './emails'
import { num, toRegisterShift, toSale, toSaleDraft } from './mappers'
import type { N, RegisterShiftRow, SaleDraftRow, SaleRow, SaleTaxLineRow } from './rows'

const SELECT = '*, sale_items(*), sale_payments(*), sale_tax_lines(*)'

export async function listSales(query: SalesQuery = {}): Promise<Sale[]> {
  const { businessId, storeId } = await ctx()
  let q = db().from('sales').select(SELECT).eq('business_id', businessId).order('created_at', { ascending: false })
  if (!query.allStores) q = q.eq('store_id', storeId)
  if (query.range) q = q.gte('created_at', query.range.from).lte('created_at', query.range.to)
  if (query.status) q = q.eq('status', query.status)
  if (query.paymentStatus) q = q.eq('payment_status', query.paymentStatus)
  if (query.customerId) q = q.eq('customer_id', query.customerId)
  return (await run<SaleRow[]>(q)).map(toSale)
}

export async function getSale(id: ID): Promise<Sale | null> {
  const { businessId } = await ctx()
  const row = await run<SaleRow | null>(db().from('sales').select(SELECT).eq('business_id', businessId).eq('id', id).maybeSingle())
  return row ? toSale(row) : null
}

export async function getTransactionsSummary(query: SalesQuery = {}): Promise<TransactionsSummary> {
  const { businessId, storeId } = await ctx()
  const s = await rpc<{ transaction_value: N; returns_value: N; gross_value: N; completed_sales: number; avg_sale_net: N }>('get_transactions_summary', {
    p_business_id: businessId, p_store_id: query.allStores ? null : storeId, p_from: query.range?.from ?? null, p_to: query.range?.to ?? null,
    p_payment_status: query.paymentStatus ?? null, p_customer_id: query.customerId ?? null,
  })
  return { transactionValue: num(s.transaction_value), grossValue: num(s.gross_value), returnsValue: num(s.returns_value), completedSales: s.completed_sales, avgSaleNet: num(s.avg_sale_net) }
}

/** Prices are looked up by the database: only ids and quantities are sent. */
const toItems = (items: CompleteSaleInput['items']) => items.map((i) => ({ product_id: i.productId, variant_id: i.variantId ?? null, quantity: i.quantity }))

interface Totals { subtotal: N; discount_amount: N; tax_lines: SaleTaxLineRow[]; tax_amount: N; total: N; cost_total: N }

export async function previewSaleTotals(input: Pick<CompleteSaleInput, 'items' | 'discount' | 'promotionId'>): Promise<SaleTotals> {
  if (input.items.length === 0) return { subtotal: 0, discountAmount: 0, taxLines: [], taxAmount: 0, total: 0, costTotal: 0 }
  const { businessId, storeId } = await ctx()
  const t = await rpc<Totals>('preview_sale_totals', { p_business_id: businessId, p_store_id: storeId, p_items: toItems(input.items), p_discount: input.discount ?? null, p_promotion_id: input.promotionId ?? null })
  return {
    subtotal: num(t.subtotal), discountAmount: num(t.discount_amount), taxAmount: num(t.tax_amount), total: num(t.total), costTotal: num(t.cost_total),
    taxLines: (t.tax_lines ?? []).map((l) => ({ taxRateId: l.tax_rate_id ?? l.name, name: l.name, rate: num(l.rate), amount: num(l.amount) })),
  }
}

export async function completeSale(input: CompleteSaleInput): Promise<Sale> {
  const { businessId, storeId } = await ctx()
  const row = await rpc<SaleRow>('complete_sale', {
    p_business_id: businessId, p_store_id: storeId, p_items: toItems(input.items), p_payment_method: input.paymentMethod, p_amount_paid: input.amountPaid,
    p_customer_id: input.customerId ?? null, p_discount: input.discount ?? null, p_promotion_id: input.promotionId ?? null, p_note: input.note ?? null,
    // A fresh reference per checkout: if the network repeats the request, the sale is recorded once.
    p_client_ref: newId(),
  })
  const sale = toSale(row)
  if (sale.items.some((i) => i.type === 'product')) sendDailyEmail(`isowo.lowStockAsked.${storeId}`, { kind: 'low_stock_digest', businessId, storeId })
  return sale
}

export async function recordPayment(saleId: ID, payment: { method: PaymentMethod; amount: number; reference?: string }): Promise<Sale> {
  return toSale(await rpc<SaleRow>('record_sale_payment', { p_sale_id: saleId, p_method: payment.method, p_amount: payment.amount, p_reference: payment.reference ?? null }))
}

/** Cancels a sale and puts its products back in stock. Needs the void-sale permission. */
export const voidSale = async (saleId: ID): Promise<Sale> => toSale(await rpc<SaleRow>('void_sale', { p_sale_id: saleId }))
/** Marks a sale as fully returned and puts its products back in stock. */
export const returnSale = async (saleId: ID): Promise<Sale> => toSale(await rpc<SaleRow>('return_sale', { p_sale_id: saleId }))

/** Emails the receipt to the address saved on the customer. */
export async function emailReceipt(saleId: ID): Promise<{ sent: boolean }> {
  const { businessId } = await ctx()
  return { sent: (await sendEmail({ kind: 'receipt', businessId, saleId })).sent }
}

// ------------------------------------------------------------------ drafts
export async function listSaleDrafts(): Promise<SaleDraft[]> {
  const { businessId, storeId } = await ctx()
  return (await run<SaleDraftRow[]>(db().from('sale_drafts').select('*').eq('business_id', businessId).eq('store_id', storeId).order('created_at', { ascending: false }))).map(toSaleDraft)
}

export async function saveSaleDraft(input: SaleDraftInput): Promise<SaleDraft> {
  const { businessId, storeId } = await ctx()
  return toSaleDraft(await run<SaleDraftRow>(db().from('sale_drafts').insert({ business_id: businessId, store_id: storeId, name: input.name, lines: input.lines, discount: input.discount, total: input.total }).select('*').single()))
}

export async function deleteSaleDraft(id: ID): Promise<void> {
  await run(db().from('sale_drafts').delete().eq('id', id))
}

// --------------------------------------------------------- register shifts
export async function listRegisterShifts(): Promise<RegisterShift[]> {
  const { businessId, storeId } = await ctx()
  return (await run<RegisterShiftRow[]>(db().from('register_shifts').select('*').eq('business_id', businessId).eq('store_id', storeId).order('opened_at', { ascending: false }).limit(30))).map(toRegisterShift)
}

export async function openRegisterShift(openingCash: number): Promise<RegisterShift> {
  const { businessId, storeId } = await ctx()
  return toRegisterShift(await rpc<RegisterShiftRow>('open_register_shift', { p_business_id: businessId, p_store_id: storeId, p_opening_cash: openingCash }))
}

/** The database works out the expected cash and the variance from the payments it holds. */
export async function closeRegisterShift(id: ID, closingCash: number): Promise<RegisterShift> {
  return toRegisterShift(await runOne<RegisterShiftRow>(db().rpc('close_register_shift', { p_shift_id: id, p_closing_cash: closingCash }), 'Shift not found.'))
}
