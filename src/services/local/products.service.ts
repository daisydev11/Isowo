import type { ID, InventorySummary, Product, ProductStatus, ProductType, ProductVariant } from '@/types'
import { newId } from '@/utils/id'
import { productStock, stockLevel, variantCost, variantPrice } from '@/utils/stock'
import { appendActivity } from './activity.service'
import { nowIso, readDb, respond, ServiceError, writeDb, type Database } from './db'
import { requireSession } from './session'

export type VariantInput = Omit<ProductVariant, 'id'> & { id?: ID }

export interface ProductInput {
  name: string
  type: ProductType
  sku?: string
  category?: string
  description?: string
  imageUrl?: string
  costPrice: number
  sellingPrice: number
  quantity?: number
  reorderLevel?: number
  variants?: VariantInput[]
  status?: ProductStatus
}

function find(db: Database, id: ID, businessId: ID): Product {
  const product = db.products.find((p) => p.id === id && p.businessId === businessId)
  if (!product) throw new ServiceError('Item not found.', 'not_found')
  return product
}

const toVariants = (variants: VariantInput[] | undefined): ProductVariant[] => (variants ?? []).map((v) => ({ ...v, id: v.id ?? newId() }))

export async function listProducts(options: { status?: ProductStatus; type?: ProductType; allStores?: boolean } = {}): Promise<Product[]> {
  const { businessId, storeId } = requireSession()
  const rows = readDb()
    .products.filter((p) => p.businessId === businessId && (options.allStores || p.storeId === storeId))
    .filter((p) => (options.status ? p.status === options.status : true))
    .filter((p) => (options.type ? p.type === options.type : true))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return respond(rows)
}

export async function getProduct(id: ID): Promise<Product | null> {
  const { businessId } = requireSession()
  return respond(readDb().products.find((p) => p.id === id && p.businessId === businessId) ?? null)
}

export async function listCategories(): Promise<string[]> {
  const { businessId } = requireSession()
  const names = readDb().products.filter((p) => p.businessId === businessId && p.category).map((p) => p.category as string)
  return respond(Array.from(new Set(names)).sort())
}

export async function getInventorySummary(): Promise<InventorySummary> {
  const { businessId, storeId } = requireSession()
  const all = readDb().products.filter((p) => p.businessId === businessId && p.storeId === storeId)
  const active = all.filter((p) => p.status === 'active' && p.type === 'product')
  let cost = 0
  let retail = 0
  for (const p of active) {
    if (p.variants.length > 0) {
      for (const v of p.variants) {
        cost += v.stock * variantCost(p, v)
        retail += v.stock * variantPrice(p, v)
      }
    } else {
      cost += p.quantity * p.costPrice
      retail += p.quantity * p.sellingPrice
    }
  }
  const count = (status: ProductStatus) => all.filter((p) => p.status === status).length
  return respond({
    totalCostValue: cost,
    totalRetailValue: retail,
    projectedMarginPct: retail > 0 ? ((retail - cost) / retail) * 100 : 0,
    lowStockCount: active.filter((p) => stockLevel(p) !== 'ok').length,
    counts: { active: count('active'), draft: count('draft'), archived: count('archived') },
  })
}

/** Internal: also used by the sample data loader. */
export function insertProduct(db: Database, businessId: ID, storeId: ID, input: ProductInput): Product {
  const now = nowIso()
  const product: Product = {
    id: newId(), businessId, storeId, name: input.name.trim(), type: input.type, sku: input.sku, category: input.category,
    description: input.description, imageUrl: input.imageUrl, costPrice: input.costPrice, sellingPrice: input.sellingPrice,
    quantity: input.type === 'service' ? 0 : (input.quantity ?? 0), reorderLevel: input.reorderLevel ?? 0,
    variants: input.type === 'service' ? [] : toVariants(input.variants), status: input.status ?? 'active', createdAt: now, updatedAt: now,
  }
  db.products.push(product)
  return product
}

export async function createProduct(input: ProductInput): Promise<Product> {
  const { businessId, storeId } = requireSession()
  return respond(
    writeDb((db) => {
      const product = insertProduct(db, businessId, storeId, input)
      appendActivity(db, { action: 'CREATE', resourceType: 'Inventory', resourceId: product.id, summary: `Added item ${product.name}`, details: { stock: productStock(product) } })
      return product
    }),
  )
}

export async function updateProduct(id: ID, patch: Partial<ProductInput>): Promise<Product> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const product = find(db, id, businessId)
      const { variants, ...rest } = patch
      Object.assign(product, rest, { updatedAt: nowIso() })
      if (variants) product.variants = toVariants(variants)
      if (product.type === 'service') {
        product.quantity = 0
        product.variants = []
      }
      appendActivity(db, { action: 'UPDATE', resourceType: 'Inventory', resourceId: id, summary: `Updated item ${product.name}` })
      return product
    }),
  )
}

/** Adds to or takes from stock. Pass a variant id for items with variants. */
export async function adjustStock(id: ID, delta: number, options: { variantId?: ID; reason?: string } = {}): Promise<Product> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const product = find(db, id, businessId)
      if (product.type === 'service') throw new ServiceError('Services do not carry stock.')
      if (product.variants.length > 0) {
        const variant = product.variants.find((v) => v.id === options.variantId)
        if (!variant) throw new ServiceError('Choose which variant to adjust.')
        variant.stock = Math.max(0, variant.stock + delta)
      } else {
        product.quantity = Math.max(0, product.quantity + delta)
      }
      product.updatedAt = nowIso()
      appendActivity(db, { action: 'UPDATE', resourceType: 'Inventory', resourceId: id, summary: `Stock ${delta >= 0 ? 'added to' : 'removed from'} ${product.name}`, details: { delta, reason: options.reason ?? null } })
      return product
    }),
  )
}

async function setStatus(id: ID, status: ProductStatus, action: 'ARCHIVE' | 'RESTORE'): Promise<Product> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const product = find(db, id, businessId)
      product.status = status
      product.updatedAt = nowIso()
      appendActivity(db, { action, resourceType: 'Inventory', resourceId: id, summary: `${action === 'ARCHIVE' ? 'Archived' : 'Restored'} item ${product.name}` })
      return product
    }),
  )
}

export const archiveProduct = (id: ID) => setStatus(id, 'archived', 'ARCHIVE')
export const restoreProduct = (id: ID) => setStatus(id, 'active', 'RESTORE')

export async function deleteProduct(id: ID): Promise<void> {
  const { businessId } = requireSession()
  writeDb((db) => {
    const product = find(db, id, businessId)
    if (db.sales.some((s) => s.items.some((i) => i.productId === id))) throw new ServiceError('This item appears on past sales. Archive it instead.')
    db.products = db.products.filter((p) => p.id !== id)
    appendActivity(db, { action: 'DELETE', resourceType: 'Inventory', resourceId: id, summary: `Deleted item ${product.name}` })
  })
  return respond(undefined)
}
