import type { Product, ProductVariant, StockLevel } from '@/types'

/** Units on hand. Services have no stock. Items with variants sum their variants. */
export function productStock(product: Product): number {
  if (product.type === 'service') return 0
  if (product.variants.length > 0) return product.variants.reduce((sum, v) => sum + v.stock, 0)
  return product.quantity
}

export function levelFor(stock: number, reorderLevel: number): StockLevel {
  if (stock <= 0) return 'out'
  if (stock <= reorderLevel) return 'low'
  return 'ok'
}

export function stockLevel(product: Product): StockLevel {
  if (product.type === 'service') return 'ok'
  return levelFor(productStock(product), product.reorderLevel)
}

export function variantPrice(product: Product, variant?: ProductVariant): number {
  return variant?.sellingPrice ?? product.sellingPrice
}

export function variantCost(product: Product, variant?: ProductVariant): number {
  return variant?.costPrice ?? product.costPrice
}

/** Profit per unit and as a share of the selling price. */
export function productMargin(product: Product): { amount: number; percent: number } {
  const amount = product.sellingPrice - product.costPrice
  return { amount, percent: product.sellingPrice > 0 ? (amount / product.sellingPrice) * 100 : 0 }
}
