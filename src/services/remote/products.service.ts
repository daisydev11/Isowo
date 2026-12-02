import type { ID, InventorySummary, Product, ProductStatus, ProductType } from '@/types'
import { newId } from '@/utils/id'
import { ServiceError } from '../errors'
import type { ProductInput, VariantInput } from '../local/products.service'
import { ctx } from './context'
import { db, defined, orNull, patchValue, rpc, run, runOne } from './core'
import { deleteFile, saveFileField, signedUrls } from './files'
import { toProduct } from './mappers'
import type { N, ProductRow } from './rows'

const SELECT = '*, product_variants(*)'

async function withImages(rows: ProductRow[]): Promise<Product[]> {
  const urls = await signedUrls('product-images', rows.map((r) => r.image_path))
  return rows.map((r) => toProduct(r, r.image_path ? urls.get(r.image_path) : undefined))
}

export async function listProducts(options: { status?: ProductStatus; type?: ProductType; allStores?: boolean } = {}): Promise<Product[]> {
  const { businessId, storeId } = await ctx()
  let query = db().from('products').select(SELECT).eq('business_id', businessId).order('created_at', { ascending: false })
  if (!options.allStores) query = query.eq('store_id', storeId)
  if (options.status) query = query.eq('status', options.status)
  if (options.type) query = query.eq('type', options.type)
  return withImages(await run<ProductRow[]>(query))
}

async function fetchRow(id: ID): Promise<ProductRow | null> {
  const { businessId } = await ctx()
  return run<ProductRow | null>(db().from('products').select(SELECT).eq('business_id', businessId).eq('id', id).maybeSingle())
}

export async function getProduct(id: ID): Promise<Product | null> {
  const row = await fetchRow(id)
  return row ? (await withImages([row]))[0] : null
}

async function mustGet(id: ID): Promise<Product> {
  const product = await getProduct(id)
  if (!product) throw new ServiceError('Item not found.', 'not_found')
  return product
}

export async function listCategories(): Promise<string[]> {
  const { businessId } = await ctx()
  const rows = await run<{ name: string }[]>(db().from('product_categories').select('name').eq('business_id', businessId).order('name'))
  return rows.map((r) => r.name)
}

export async function getInventorySummary(): Promise<InventorySummary> {
  const { businessId, storeId } = await ctx()
  const s = await rpc<{ total_cost_value: N; total_retail_value: N; projected_margin_pct: N; low_stock_count: number; counts: Record<ProductStatus, number> }>('get_inventory_summary', { p_business_id: businessId, p_store_id: storeId })
  return { totalCostValue: Number(s.total_cost_value), totalRetailValue: Number(s.total_retail_value), projectedMarginPct: Number(s.projected_margin_pct), lowStockCount: s.low_stock_count, counts: s.counts }
}

const columns = (input: Partial<ProductInput>) => defined({
  name: input.name?.trim(), type: input.type, sku: patchValue(input.sku), category: patchValue(input.category), description: patchValue(input.description),
  cost_price: input.costPrice, selling_price: input.sellingPrice, quantity: input.type === 'service' ? 0 : input.quantity, reorder_level: input.reorderLevel, status: input.status,
})

/** Makes the stored options match the form: new ones added, changed ones updated, missing ones removed. */
async function syncVariants(businessId: ID, productId: ID, variants: VariantInput[], existingIds: ID[]): Promise<void> {
  const rows = variants.map((v, position) => ({
    id: v.id && existingIds.includes(v.id) ? v.id : newId(), business_id: businessId, product_id: productId, name: v.name.trim(), options: v.options ?? {},
    sku: orNull(v.sku), stock: v.stock, cost_price: v.costPrice ?? null, selling_price: v.sellingPrice ?? null, position,
  }))
  const gone = existingIds.filter((id) => !rows.some((r) => r.id === id))
  if (gone.length > 0) await run(db().from('product_variants').delete().eq('product_id', productId).in('id', gone))
  if (rows.length > 0) await run(db().from('product_variants').upsert(rows, { onConflict: 'id' }))
}

export async function createProduct(input: ProductInput): Promise<Product> {
  const { businessId, storeId } = await ctx()
  const id = newId()
  const image_path = await saveFileField('product-images', businessId, id, input.imageUrl, null)
  try {
    await run(db().from('products').insert({ ...columns(input), id, business_id: businessId, store_id: storeId, image_path }))
    if (input.type !== 'service' && input.variants?.length) await syncVariants(businessId, id, input.variants, [])
  } catch (error) {
    // Nothing should be left behind when the item was not saved in full.
    await deleteFile('product-images', image_path)
    await db().from('products').delete().eq('id', id)
    throw error
  }
  return mustGet(id)
}

export async function updateProduct(id: ID, patch: Partial<ProductInput>): Promise<Product> {
  const { businessId } = await ctx()
  const current = await fetchRow(id)
  if (!current) throw new ServiceError('Item not found.', 'not_found')
  const changes: Record<string, unknown> = columns(patch)
  if ('imageUrl' in patch) changes.image_path = await saveFileField('product-images', businessId, id, patch.imageUrl, current.image_path)
  if (Object.keys(changes).length > 0) await runOne<{ id: string }>(db().from('products').update(changes).eq('id', id).select('id').maybeSingle(), 'You do not have permission to change this item.')
  const type = patch.type ?? current.type
  const existing = (current.product_variants ?? []).map((v) => v.id)
  if (type === 'service') await syncVariants(businessId, id, [], existing)
  else if (patch.variants) await syncVariants(businessId, id, patch.variants, existing)
  return mustGet(id)
}

/** Adds to or takes from stock. The database refuses to go below zero. */
export async function adjustStock(id: ID, delta: number, options: { variantId?: ID; reason?: string } = {}): Promise<Product> {
  const row = await rpc<ProductRow>('adjust_stock', { p_product_id: id, p_delta: Math.trunc(delta), p_variant_id: options.variantId ?? null, p_reason: options.reason ?? null })
  return (await withImages([row]))[0]
}

async function setStatus(id: ID, status: ProductStatus): Promise<Product> {
  const { businessId } = await ctx()
  await runOne<{ id: string }>(db().from('products').update({ status }).eq('business_id', businessId).eq('id', id).select('id').maybeSingle(), 'Item not found.')
  return mustGet(id)
}

export const archiveProduct = (id: ID): Promise<Product> => setStatus(id, 'archived')
export const restoreProduct = (id: ID): Promise<Product> => setStatus(id, 'active')

export async function deleteProduct(id: ID): Promise<void> {
  const { businessId } = await ctx()
  const row = await runOne<{ image_path: string | null }>(db().from('products').delete().eq('business_id', businessId).eq('id', id).select('image_path').maybeSingle(), 'Item not found.')
  await deleteFile('product-images', row.image_path)
}
