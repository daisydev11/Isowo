import { CircleCheck, FilePlus2, Minus, Plus, ShoppingCart, Tag, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { MoneyText } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { SegmentedControl } from '@/components/ui/segmented'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import type { DiscountType, Promotion, SaleTotals } from '@/types'
import { cn } from '@/utils/cn'
import { formatMoney } from '@/utils/format'
import type { ResolvedLine } from './cart'

export interface DiscountDraft {
  on: boolean
  type: DiscountType
  /** Raw text from the field. */
  value: string
}

export interface CartPanelProps {
  lines: ResolvedLine[]
  totals: SaleTotals | undefined
  discount: DiscountDraft
  onDiscountChange: (next: DiscountDraft) => void
  /** Live promotions the cashier can pick from. */
  promotions: Promotion[]
  promotionId: string | null
  onPromotionChange: (id: string | null) => void
  /** Tax rates already inside the item prices, by id. */
  inclusiveTaxIds: Set<string>
  onQuantity: (key: string, quantity: number) => void
  onRemove: (key: string) => void
  onSaveDraft: () => void
  onClear: () => void
  onComplete: () => void
}

function Row({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-center justify-between gap-3', className)}>
      <span className="min-w-0">{label}</span>
      <span className="shrink-0 text-right">{children}</span>
    </div>
  )
}

function CartLineRow({ line, onQuantity, onRemove }: { line: ResolvedLine; onQuantity: CartPanelProps['onQuantity']; onRemove: CartPanelProps['onRemove'] }) {
  const atLimit = line.quantity >= line.available
  const label = `${line.product.name}${line.variant ? ` ${line.variant.name}` : ''}`
  const stepper = 'flex size-8 items-center justify-center rounded-md border border-card-border bg-background hover:bg-muted disabled:pointer-events-none disabled:opacity-40'
  return (
    <li className="py-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-medium">{line.product.name}</p>
          <p className="truncate text-[13px] text-muted-foreground">
            {line.variant && <>{line.variant.name} · </>}
            <MoneyText value={line.unitPrice} /> each
            {atLimit && Number.isFinite(line.available) && <span className="text-warning"> · all {line.available} in stock</span>}
          </p>
        </div>
        <button type="button" aria-label={`Remove ${label}`} onClick={() => onRemove(line.key)} className="-mr-1.5 flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive dark:hover:text-red-300">
          <Trash2 className="size-4" />
        </button>
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button type="button" className={stepper} aria-label={`One less ${label}`} disabled={line.quantity <= 1} onClick={() => onQuantity(line.key, line.quantity - 1)}><Minus className="size-4" /></button>
          <input
            inputMode="numeric"
            aria-label={`Quantity of ${label}`}
            value={line.quantity}
            onChange={(e) => onQuantity(line.key, Number(e.target.value.replace(/\D/g, '')) || 1)}
            className="tabular h-8 w-11 rounded-md border border-input/70 bg-background text-center text-sm font-semibold focus-visible:border-primary focus-visible:outline-none"
          />
          <button type="button" className={stepper} aria-label={`One more ${label}`} disabled={atLimit} onClick={() => onQuantity(line.key, line.quantity + 1)}><Plus className="size-4" /></button>
        </div>
        <MoneyText value={line.unitPrice * line.quantity} className="text-[15px] font-semibold" />
      </div>
    </li>
  )
}

/** Right panel of New Sale: the cart lines, the discount switch and the running totals. */
export function CartPanel(props: CartPanelProps) {
  const { lines, totals, discount, onDiscountChange, promotions, promotionId, onPromotionChange, inclusiveTaxIds, onQuantity, onRemove, onSaveDraft, onClear, onComplete } = props
  const units = lines.reduce((sum, l) => sum + l.quantity, 0)
  const subtotal = totals?.subtotal ?? 0
  const discountAmount = totals?.discountAmount ?? 0
  const total = totals?.total ?? 0
  const empty = lines.length === 0

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5 sm:px-6 sm:pt-6">
        <h2 className="flex items-center gap-2.5 text-base font-semibold"><ShoppingCart className="size-[18px]" /> Cart ({units} {units === 1 ? 'item' : 'items'})</h2>
        {!empty && (
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={onSaveDraft}><FilePlus2 /> Save draft</Button>
            <Button variant="ghost" size="sm" onClick={onClear}>Clear</Button>
          </div>
        )}
      </div>

      {empty ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-14 text-center">
          <ShoppingCart className="size-12 text-muted-foreground/60" strokeWidth={1.5} />
          <p className="mt-4 text-[15px] text-muted-foreground">Nothing in the cart yet</p>
          <p className="mt-1 text-[13px] text-muted-foreground/80">Tap an item to add it.</p>
        </div>
      ) : (
        <ul className="scrollbar-thin flex-1 divide-y divide-border overflow-y-auto px-5 sm:px-6 lg:max-h-[340px]">
          {lines.map((line) => <CartLineRow key={line.key} line={line} onQuantity={onQuantity} onRemove={onRemove} />)}
        </ul>
      )}

      <div className="space-y-3.5 border-t border-border px-5 py-5 sm:px-6">
        <Row label="Subtotal" className="text-[15px]"><MoneyText value={subtotal} className="font-semibold" /></Row>

        <div className="rounded-xl border border-primary/15 bg-primary-soft/60 px-4 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.2px] text-primary"><span className="size-1.5 rounded-full bg-primary" /> Transaction discount</span>
            <label className="flex items-center gap-2.5 text-sm font-medium">
              Apply Discount?
              <Switch checked={discount.on} onCheckedChange={(on) => onDiscountChange({ ...discount, on })} aria-label="Apply a discount to this sale" />
            </label>
          </div>
          {discount.on && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <SegmentedControl<DiscountType> aria-label="Discount type" value={discount.type} onValueChange={(type) => onDiscountChange({ ...discount, type })} options={[{ value: 'amount', label: 'Amount (₦)' }, { value: 'percent', label: 'Percentage (%)' }]} />
              <Input
                inputMode="decimal"
                className="min-w-[110px] flex-1"
                aria-label={discount.type === 'amount' ? 'Discount amount in naira' : 'Discount percentage'}
                placeholder={discount.type === 'amount' ? 'e.g. 500' : 'e.g. 10'}
                value={discount.value}
                onChange={(e) => onDiscountChange({ ...discount, value: e.target.value.replace(/[^\d.]/g, '') })}
              />
            </div>
          )}
        </div>

        {promotions.length > 0 && (
          <Row label={<span className="flex items-center gap-2 text-sm text-muted-foreground"><Tag className="size-4" /> Promotion</span>}>
            <Select value={promotionId ?? 'none'} onValueChange={(v) => onPromotionChange(v === 'none' ? null : v)}>
              <SelectTrigger fieldSize="sm" className="w-[190px]" aria-label="Promotion"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No promotion</SelectItem>
                {promotions.map((p) => <SelectItem key={p.id} value={p.id}>{p.name} ({p.type === 'percent' ? `${p.value}%` : formatMoney(p.value, { compact: true })} off)</SelectItem>)}
              </SelectContent>
            </Select>
          </Row>
        )}

        <div className="space-y-2.5 border-t border-border pt-3.5 text-sm">
          {discountAmount > 0 && <Row label={<span className="text-muted-foreground">Discount</span>}><span className="tabular text-success">-{formatMoney(discountAmount)}</span></Row>}
          <Row label={<span className="text-muted-foreground">Cart Subtotal</span>}><MoneyText value={subtotal - discountAmount} /></Row>
          {totals?.taxLines.map((tax) => (
            <Row key={tax.taxRateId} label={<span className="text-muted-foreground">{tax.name} ({tax.rate}%){inclusiveTaxIds.has(tax.taxRateId) && ' · included'}</span>}><MoneyText value={tax.amount} /></Row>
          ))}
          <Row label="Total Charged" className="border-t border-border pt-3 text-base font-bold"><MoneyText value={total} /></Row>
        </div>
      </div>

      <div className="space-y-3 border-t border-border px-5 py-4 sm:px-6">
        <Row label="Total Remaining" className="text-base font-semibold"><MoneyText value={total} className="text-xl font-bold text-success" /></Row>
        <Button size="lg" className="w-full" faded={empty} onClick={onComplete}><CircleCheck /> Complete Sale</Button>
      </div>
    </Card>
  )
}
