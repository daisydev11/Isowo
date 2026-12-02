import { ChevronDown, Layers, Package, PackagePlus, Search, SearchX } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, ErrorState, MoneyText } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { paths } from '@/navigation/paths'
import type { Product, ProductVariant } from '@/types'
import { cn } from '@/utils/cn'
import { plural } from '@/utils/format'
import { variantPrice } from '@/utils/stock'
import { isSoldOut } from './cart'

export interface ItemPickerProps {
  products: Product[] | undefined
  loading: boolean
  error: unknown
  onRetry: () => void
  onAdd: (product: Product, variant?: ProductVariant) => void
}

const TYPE_STYLE = { service: { border: 'border-l-primary', dot: 'bg-primary' }, product: { border: 'border-l-success', dot: 'bg-success' } }

function ItemCard({ product, onAdd }: { product: Product; onAdd: ItemPickerProps['onAdd'] }) {
  const [open, setOpen] = useState(false)
  const hasOptions = product.variants.length > 0
  const soldOut = isSoldOut(product)
  const stockNote = product.type === 'product' && !hasOptions && !soldOut ? `${product.quantity} left` : null
  return (
    <div className={cn('rounded-xl border border-l-4 border-card-border bg-background transition-colors duration-150', TYPE_STYLE[product.type].border, soldOut ? 'opacity-60' : 'hover:border-primary/40')}>
      <button
        type="button"
        disabled={soldOut}
        aria-expanded={hasOptions ? open : undefined}
        aria-label={hasOptions ? `${product.name}, ${plural(product.variants.length, 'option')}` : `Add ${product.name} to cart`}
        onClick={() => (hasOptions ? setOpen((v) => !v) : onAdd(product))}
        className="flex w-full items-center gap-3 rounded-xl px-4 py-3.5 text-left disabled:cursor-not-allowed"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium">{product.name}</span>
          <span className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-muted-foreground">
            <MoneyText value={product.sellingPrice} className="text-sm text-foreground" />
            {hasOptions && <span className="inline-flex items-center gap-1"><Layers className="size-3.5" />{plural(product.variants.length, 'option')}</span>}
            {stockNote && <span className="tabular">{stockNote}</span>}
            {soldOut && <Badge variant="danger-soft">Out of stock</Badge>}
          </span>
        </span>
        {hasOptions && <ChevronDown className={cn('size-[18px] shrink-0 transition-transform duration-150', open && 'rotate-180')} />}
      </button>
      {hasOptions && open && (
        <ul className="space-y-1 border-t border-border p-2">
          {product.variants.map((variant) => {
            const out = product.type === 'product' && variant.stock <= 0
            return (
              <li key={variant.id}>
                <button
                  type="button"
                  disabled={out}
                  aria-label={`Add ${product.name} ${variant.name} to cart`}
                  onClick={() => onAdd(product, variant)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-muted/60 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:bg-transparent"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{variant.name}</span>
                    <span className="tabular text-xs text-muted-foreground">{out ? 'Out of stock' : product.type === 'product' ? `${variant.stock} left` : 'Service'}</span>
                  </span>
                  <MoneyText value={variantPrice(product, variant)} className="shrink-0" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/** Left panel of New Sale: search the catalogue and tap an item to add it to the cart. */
export function ItemPicker({ products, loading, error, onRetry, onAdd }: ItemPickerProps) {
  const [search, setSearch] = useState('')
  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase()
    const list = products ?? []
    if (!needle) return list
    return list.filter((p) => [p.name, p.sku, p.category, ...p.variants.map((v) => v.name)].filter(Boolean).join(' ').toLowerCase().includes(needle))
  }, [products, search])

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="flex items-center gap-2.5 text-base font-semibold"><Package className="size-[18px]" /> Select Items</h2>
      <div className="mt-4">
        <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products and services..." aria-label="Search products and services" leading={<Search />} />
      </div>
      <div className="mt-3.5 flex items-center gap-4 text-[13px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><span className={cn('size-2 rounded-full', TYPE_STYLE.service.dot)} /> Service</span>
        <span className="inline-flex items-center gap-1.5"><span className={cn('size-2 rounded-full', TYPE_STYLE.product.dot)} /> Product</span>
      </div>
      <div className="mt-4">
        {loading ? (
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(210px,1fr))]" aria-busy>
            {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-[76px] rounded-xl" />)}
          </div>
        ) : error ? (
          <ErrorState onRetry={onRetry} />
        ) : (products ?? []).length === 0 ? (
          <EmptyState
            icon={PackagePlus}
            title="Nothing to sell yet"
            description="Add the products and services you offer. They will show up here, ready to drop into a cart."
            action={<Button asChild><Link to={paths.inventory}><PackagePlus /> Add an item</Link></Button>}
          />
        ) : shown.length === 0 ? (
          <EmptyState icon={SearchX} size="compact" title="No match" description={`Nothing in your catalogue matches "${search.trim()}". Try a shorter word.`} action={<Button variant="outline" onClick={() => setSearch('')}>Clear search</Button>} />
        ) : (
          <div className="grid items-start gap-3 [grid-template-columns:repeat(auto-fill,minmax(210px,1fr))]">
            {shown.map((product) => <ItemCard key={product.id} product={product} onAdd={onAdd} />)}
          </div>
        )}
      </div>
    </Card>
  )
}
