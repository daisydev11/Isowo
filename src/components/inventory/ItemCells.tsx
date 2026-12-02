import { Boxes, Package, Wrench } from 'lucide-react'
import { MoneyText } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import type { Product, StockLevel } from '@/types'
import { cn } from '@/utils/cn'
import { formatNumber, formatPercent, plural } from '@/utils/format'
import { productMargin, productStock, stockLevel } from '@/utils/stock'

export function ItemThumb({ product, size = 'default' }: { product: Pick<Product, 'imageUrl' | 'type' | 'name'>; size?: 'default' | 'lg' }) {
  const box = size === 'lg' ? 'size-16 rounded-xl' : 'size-10 rounded-lg'
  if (product.imageUrl) return <img src={product.imageUrl} alt="" className={cn(box, 'shrink-0 border border-card-border object-cover')} />
  const Icon = product.type === 'service' ? Wrench : Package
  return (
    <span className={cn(box, 'flex shrink-0 items-center justify-center bg-muted text-muted-foreground')}>
      <Icon className={size === 'lg' ? 'size-6' : 'size-[18px]'} />
    </span>
  )
}

export function ItemNameCell({ product }: { product: Product }) {
  const sub = product.variants.length > 0 ? `${plural(product.variants.length, 'variant')}` : (product.category ?? product.sku ?? null)
  return (
    <div className="flex min-w-[180px] items-center gap-3">
      <ItemThumb product={product} />
      <div className="min-w-0">
        <p className="truncate text-[15px] font-medium">{product.name}</p>
        {sub && <p className="truncate text-[13px] text-muted-foreground">{sub}</p>}
      </div>
    </div>
  )
}

export function TypePill({ type }: { type: Product['type'] }) {
  return type === 'product' ? <Badge variant="primary" className="border border-primary/15 px-2.5 py-1">Product</Badge> : <Badge variant="outline" className="px-2.5 py-1">Service</Badge>
}

export function LevelPill({ level }: { level: StockLevel }) {
  if (level === 'low') return <Badge variant="warning" className="px-2.5 py-1">Low Stock</Badge>
  if (level === 'out') return <Badge variant="danger-soft" className="px-2.5 py-1">Out</Badge>
  return null
}

export function StockCell({ product }: { product: Product }) {
  if (product.type === 'service') return <span className="text-muted-foreground" aria-label="Services carry no stock">—</span>
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <Boxes className="size-4 text-muted-foreground" aria-hidden />
      <span className="tabular">{formatNumber(productStock(product))}</span>
      <LevelPill level={stockLevel(product)} />
    </span>
  )
}

export function MarginCell({ product }: { product: Product }) {
  const margin = productMargin(product)
  return (
    <div className="whitespace-nowrap">
      <MoneyText value={margin.amount} className="font-semibold" />
      <p className="tabular text-[13px] text-muted-foreground">{formatPercent(margin.percent)}</p>
    </div>
  )
}
