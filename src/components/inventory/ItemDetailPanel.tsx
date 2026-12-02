import { Archive, ArchiveRestore, Pencil } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { MoneyText, SlideOver } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Product } from '@/types'
import { formatDate, formatNumber, formatPercent } from '@/utils/format'
import { levelFor, productMargin, productStock, stockLevel, variantPrice } from '@/utils/stock'
import { ItemThumb, LevelPill, TypePill } from './ItemCells'
import { StockAdjustForm } from './StockAdjustForm'

interface ItemDetailPanelProps {
  product: Product | null
  /** Scroll straight to the stock form (the row menu's "Adjust stock"). */
  focusAdjust?: boolean
  onClose: () => void
  onEdit: (product: Product) => void
  onArchive: (product: Product) => void
  onRestore: (product: Product) => void
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words text-[15px] font-medium">{children}</dd>
    </div>
  )
}

const STATUS_LABEL = { active: null, draft: 'Draft', archived: 'Archived' } as const

export function ItemDetailPanel({ product, focusAdjust, onClose, onEdit, onArchive, onRestore }: ItemDetailPanelProps) {
  const adjustRef = useRef<HTMLElement>(null)
  const id = product?.id
  useEffect(() => {
    if (!id || !focusAdjust) return
    const timer = window.setTimeout(() => adjustRef.current?.scrollIntoView({ block: 'start' }), 250)
    return () => window.clearTimeout(timer)
  }, [id, focusAdjust])

  if (!product) return <SlideOver open={false} onOpenChange={onClose} title="Item details">{null}</SlideOver>
  const margin = productMargin(product)
  const isProduct = product.type === 'product'
  const status = STATUS_LABEL[product.status]

  return (
    <SlideOver
      open
      wide
      onOpenChange={(open) => !open && onClose()}
      title="Item details"
      description={`Added ${formatDate(product.createdAt)} · last changed ${formatDate(product.updatedAt)}`}
      footer={
        <>
          {product.status === 'archived' ? (
            <Button variant="outline" onClick={() => onRestore(product)}><ArchiveRestore /> Restore</Button>
          ) : (
            <Button variant="outline" onClick={() => onArchive(product)}><Archive /> Archive</Button>
          )}
          <Button onClick={() => onEdit(product)}><Pencil /> Edit item</Button>
        </>
      }
    >
      <div className="flex items-start gap-4">
        <ItemThumb product={product} size="lg" />
        <div className="min-w-0">
          <h3 className="break-words text-lg font-semibold leading-6">{product.name}</h3>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <TypePill type={product.type} />
            {status && <Badge variant="neutral" className="px-2.5 py-1">{status}</Badge>}
            {isProduct && <LevelPill level={stockLevel(product)} />}
          </div>
        </div>
      </div>
      {product.description && <p className="text-[15px] leading-6 text-muted-foreground">{product.description}</p>}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-xl border border-card-border bg-card p-4 sm:grid-cols-3">
        <Fact label="Cost price"><MoneyText value={product.costPrice} /></Fact>
        <Fact label="Selling price"><MoneyText value={product.sellingPrice} /></Fact>
        <Fact label="Margin"><MoneyText value={margin.amount} /> <span className="tabular text-[13px] font-normal text-muted-foreground">({formatPercent(margin.percent)})</span></Fact>
        {isProduct && <Fact label="In stock"><span className="tabular">{formatNumber(productStock(product))}</span></Fact>}
        {isProduct && <Fact label="Reorder level"><span className="tabular">{formatNumber(product.reorderLevel)}</span></Fact>}
        <Fact label="SKU">{product.sku ?? '—'}</Fact>
        <Fact label="Category">{product.category ?? '—'}</Fact>
      </dl>

      {product.variants.length > 0 && (
        <section aria-labelledby="detail-variants">
          <h4 id="detail-variants" className="text-[15px] font-semibold">Variants</h4>
          <ul className="mt-2 divide-y divide-border rounded-xl border border-card-border bg-card">
            {product.variants.map((variant) => (
              <li key={variant.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-medium">{variant.name}</p>
                  <p className="text-[13px] text-muted-foreground"><MoneyText value={variantPrice(product, variant)} />{variant.sku ? ` · ${variant.sku}` : ''}</p>
                </div>
                <span className="flex shrink-0 items-center gap-2 text-[15px]">
                  <span className="tabular">{formatNumber(variant.stock)}</span>
                  <LevelPill level={levelFor(variant.stock, 0)} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {isProduct && product.status !== 'archived' && (
        <section ref={adjustRef} aria-labelledby="detail-adjust" className="scroll-mt-4 rounded-xl border border-card-border bg-card p-4">
          <h4 id="detail-adjust" className="text-[15px] font-semibold">Adjust stock</h4>
          <p className="mb-4 mt-1 text-[13px] text-muted-foreground">Record a delivery, a return, or goods you had to write off.</p>
          <StockAdjustForm key={product.id} product={product} />
        </section>
      )}
    </SlideOver>
  )
}
