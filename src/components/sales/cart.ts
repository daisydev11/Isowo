import type { CartLineInput, Discount, ID, PaymentStatus, Product, ProductVariant, Promotion } from '@/types'
import { variantPrice } from '@/utils/stock'

/** One line in the cart. Names and prices are looked up from the catalogue when shown. */
export interface CartLine {
  productId: ID
  variantId?: ID
  quantity: number
}

export interface SaleDraft {
  id: string
  name: string
  lines: CartLine[]
  discount: Discount | null
  /** Total when the draft was saved, for the list only. */
  total: number
  savedAt: string
}

/** A cart line joined to its catalogue record. */
export interface ResolvedLine extends CartLine {
  key: string
  product: Product
  variant?: ProductVariant
  unitPrice: number
  /** Units that can still be sold. Infinity for services. */
  available: number
}

export const lineKey = (productId: ID, variantId?: ID) => `${productId}:${variantId ?? ''}`

/** Units on hand for a product or one of its variants. Services never run out. */
export function availableFor(product: Product, variant?: ProductVariant): number {
  if (product.type === 'service') return Number.POSITIVE_INFINITY
  return variant ? variant.stock : product.quantity
}

/** True when nothing of this item (in any option) can be sold. */
export function isSoldOut(product: Product): boolean {
  if (product.type === 'service') return false
  if (product.variants.length > 0) return product.variants.every((v) => v.stock <= 0)
  return product.quantity <= 0
}

/** Joins cart lines to the catalogue and drops lines whose item has gone. */
export function resolveLines(lines: CartLine[], products: Product[]): ResolvedLine[] {
  const out: ResolvedLine[] = []
  for (const line of lines) {
    const product = products.find((p) => p.id === line.productId)
    if (!product) continue
    const variant = line.variantId ? product.variants.find((v) => v.id === line.variantId) : undefined
    if (product.variants.length > 0 && !variant) continue
    out.push({ ...line, key: lineKey(line.productId, line.variantId), product, variant, unitPrice: variantPrice(product, variant), available: availableFor(product, variant) })
  }
  return out
}

export const toInputLines = (lines: CartLine[]): CartLineInput[] => lines.map((l) => ({ productId: l.productId, variantId: l.variantId, quantity: l.quantity }))

/** Picks the live promotion that takes the most off this subtotal. */
export function bestPromotion(promotions: Promotion[], subtotal: number): Promotion | undefined {
  const worth = (p: Promotion) => (p.type === 'percent' ? (subtotal * Math.min(p.value, 100)) / 100 : Math.min(p.value, subtotal))
  return [...promotions].sort((a, b) => worth(b) - worth(a))[0]
}

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = { paid: 'Paid', partial: 'Part-paid', unpaid: 'Unpaid' }

export function paymentStatusOf(total: number, amountPaid: number): PaymentStatus {
  if (amountPaid >= total) return 'paid'
  return amountPaid > 0 ? 'partial' : 'unpaid'
}

/** Reads a money field: strips commas and anything that is not a number. */
export function parseAmount(text: string): number {
  const value = Number(text.replace(/,/g, '').trim())
  return Number.isFinite(value) && value > 0 ? value : 0
}
