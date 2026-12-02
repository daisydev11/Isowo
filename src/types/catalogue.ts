import type { ID, ISODate } from './common'

export type ProductType = 'product' | 'service'
export type ProductStatus = 'active' | 'draft' | 'archived'

export interface ProductVariant {
  id: ID
  /** Display name, e.g. "10 / Pink". */
  name: string
  /** e.g. { Size: '10', Colour: 'Pink' } */
  options: Record<string, string>
  sku?: string
  stock: number
  /** Overrides the parent price when set. */
  costPrice?: number
  sellingPrice?: number
}

export interface Product {
  id: ID
  businessId: ID
  storeId: ID
  name: string
  type: ProductType
  sku?: string
  category?: string
  description?: string
  /** Data URL or remote URL. */
  imageUrl?: string
  costPrice: number
  sellingPrice: number
  /** Stock for items without variants. Ignored for services and when variants exist. */
  quantity: number
  reorderLevel: number
  variants: ProductVariant[]
  status: ProductStatus
  createdAt: ISODate
  updatedAt: ISODate
}

export type StockLevel = 'ok' | 'low' | 'out'

export interface InventorySummary {
  totalCostValue: number
  totalRetailValue: number
  projectedMarginPct: number
  lowStockCount: number
  counts: Record<ProductStatus, number>
}
