import { useMemo } from 'react'
import { useProducts } from '@/hooks/queries'
import type { ProductType } from '@/types'
import { variantCost, variantPrice } from '@/utils/stock'

export interface CatalogueOption {
  /** `${productId}|${variantId}` */
  value: string
  productId: string
  variantId?: string
  name: string
  type: ProductType
  cost: number
  price: number
  stock: number
}

/** Active items in the selected store, one option per variant. */
export function useCatalogue(filter: 'all' | 'product' | 'service' = 'all') {
  const query = useProducts({ status: 'active' })
  const options = useMemo<CatalogueOption[]>(
    () => (query.data ?? []).filter((p) => filter === 'all' || p.type === filter).flatMap((p) =>
      p.variants.length > 0
        ? p.variants.map((v) => ({ value: `${p.id}|${v.id}`, productId: p.id, variantId: v.id, name: `${p.name} (${v.name})`, type: p.type, cost: variantCost(p, v), price: variantPrice(p, v), stock: v.stock }))
        : [{ value: `${p.id}|`, productId: p.id, name: p.name, type: p.type, cost: p.costPrice, price: p.sellingPrice, stock: p.type === 'service' ? Number.POSITIVE_INFINITY : p.quantity }],
    ),
    [query.data, filter],
  )
  return { options, isLoading: query.isLoading }
}
