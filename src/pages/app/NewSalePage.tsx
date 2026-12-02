import { CircleCheck, FileClock, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CartPanel, type DiscountDraft } from '@/components/sales/CartPanel'
import { DraftsPanel } from '@/components/sales/DraftsPanel'
import { ItemPicker } from '@/components/sales/ItemPicker'
import { PaymentStep, type PaymentChoice } from '@/components/sales/PaymentStep'
import { ReceiptWithActions } from '@/components/sales/Receipt'
import { SplitPanels } from '@/components/sales/SplitPanels'
import { bestPromotion, lineKey, parseAmount, resolveLines, toInputLines, type CartLine, type SaleDraft } from '@/components/sales/cart'
import { useSaleTotals } from '@/components/sales/useSaleTotals'
import { PageHeader } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { useProducts, usePromotions, useSaleDrafts, useTaxRates } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { completeSale, deleteSaleDraft, saveSaleDraft } from '@/services'
import type { Discount, Product, ProductVariant, Sale } from '@/types'
import { formatDate, formatMoney, formatTime, plural } from '@/utils/format'
import { notify } from '@/utils/toast'

const NO_DISCOUNT: DiscountDraft = { on: false, type: 'amount', value: '' }

export default function NewSalePage() {
  const products = useProducts({ status: 'active' })
  const promotions = usePromotions({ archived: false, liveOnly: true })
  const taxRates = useTaxRates({ archived: false })
  // Drafts are saved through the service layer: on this device in the demo, on the account when online.
  const draftList = useSaleDrafts()
  const drafts = draftList.data ?? []

  const [cart, setCart] = useState<CartLine[]>([])
  const [discountDraft, setDiscountDraft] = useState<DiscountDraft>(NO_DISCOUNT)
  /** undefined: let the page pick the best live promotion. null: the cashier chose none. */
  const [promotionChoice, setPromotionChoice] = useState<string | null | undefined>(undefined)
  const [payOpen, setPayOpen] = useState(false)
  const [draftsOpen, setDraftsOpen] = useState(false)
  const [completed, setCompleted] = useState<Sale | null>(null)

  const lines = useMemo(() => resolveLines(cart, products.data ?? []), [cart, products.data])
  const units = lines.reduce((sum, l) => sum + l.quantity, 0)
  const roughSubtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0)
  const live = promotions.data ?? []
  const promotionId = lines.length === 0 ? null : promotionChoice === undefined ? bestPromotion(live, roughSubtotal)?.id ?? null : live.some((p) => p.id === promotionChoice) ? promotionChoice : null
  const discount: Discount | null = discountDraft.on && parseAmount(discountDraft.value) > 0 ? { type: discountDraft.type, value: parseAmount(discountDraft.value) } : null
  const totals = useSaleTotals(lines, discount, promotionId)
  const total = lines.length === 0 ? 0 : totals.data?.total ?? 0
  const inclusiveTaxIds = useMemo(() => new Set((taxRates.data ?? []).filter((t) => t.inclusive).map((t) => t.id)), [taxRates.data])

  const resetCart = () => { setCart([]); setDiscountDraft(NO_DISCOUNT); setPromotionChoice(undefined) }

  const addItem = (product: Product, variant?: ProductVariant) => {
    const key = lineKey(product.id, variant?.id)
    const inCart = cart.find((l) => lineKey(l.productId, l.variantId) === key)?.quantity ?? 0
    const available = product.type === 'service' ? Number.POSITIVE_INFINITY : variant ? variant.stock : product.quantity
    const label = `${product.name}${variant ? ` (${variant.name})` : ''}`
    if (inCart >= available) { notify.error('No more in stock', `All ${available} of ${label} are already in the cart.`); return }
    setCompleted(null)
    setCart((current) => (inCart > 0 ? current.map((l) => (lineKey(l.productId, l.variantId) === key ? { ...l, quantity: l.quantity + 1 } : l)) : [...current, { productId: product.id, variantId: variant?.id, quantity: 1 }]))
  }
  const setQuantity = (key: string, quantity: number) => {
    const line = lines.find((l) => l.key === key)
    if (!line) return
    const next = Math.max(1, Math.min(quantity, line.available))
    setCart((current) => current.map((l) => (lineKey(l.productId, l.variantId) === key ? { ...l, quantity: next } : l)))
  }
  const removeLine = (key: string) => setCart((current) => current.filter((l) => lineKey(l.productId, l.variantId) !== key))

  const storeDraft = useAppMutation(saveSaleDraft, {
    success: (draft) => ({ title: 'Draft saved', detail: `${draft.name} is waiting in Drafts with ${plural(draft.lines.reduce((sum, l) => sum + l.quantity, 0), 'item')}.` }),
    errorTitle: 'Draft not saved',
    onSuccess: () => resetCart(),
  })
  const removeDraft = useAppMutation(deleteSaleDraft, { errorTitle: 'Draft not removed' })
  const saveDraft = (name: string) => {
    if (lines.length === 0 || storeDraft.isPending) return
    const now = new Date().toISOString()
    storeDraft.mutate({ name: name || `Draft · ${formatDate(now)}, ${formatTime(now)}`, lines: cart, discount, total })
  }
  const resumeDraft = (draft: SaleDraft) => {
    const usable = resolveLines(draft.lines, products.data ?? []).filter((l) => l.available > 0).map((l) => ({ productId: l.productId, variantId: l.variantId, quantity: Math.min(l.quantity, l.available) }))
    setCart(usable)
    setDiscountDraft(draft.discount ? { on: true, type: draft.discount.type, value: String(draft.discount.value) } : NO_DISCOUNT)
    setPromotionChoice(undefined)
    removeDraft.mutate(draft.id)
    setCompleted(null)
    setDraftsOpen(false)
    const dropped = draft.lines.length - usable.length
    notify.success('Draft resumed', dropped > 0 ? `${plural(dropped, 'item')} could not be restored because they are out of stock or gone.` : `${draft.name} is back in the cart.`)
  }
  const deleteDraft = (draft: SaleDraft) => {
    removeDraft.mutate(draft.id, { onSuccess: () => notify.success('Draft deleted', `${draft.name} was removed.`) })
  }

  const sale = useAppMutation(completeSale, {
    success: (s) => ({ title: 'Sale completed', detail: `${s.receiptNo} · ${formatMoney(s.total)} for ${s.customerName}.` }),
    errorTitle: 'Sale not completed',
    onSuccess: (s) => { setCompleted(s); setPayOpen(false); resetCart() },
  })
  const confirm = (choice: PaymentChoice) => sale.mutate({ items: toInputLines(cart), discount, promotionId: promotionId ?? undefined, ...choice })
  const startPayment = () => {
    if (lines.length === 0) { notify.error('The cart is empty', 'Add at least one item before you complete the sale.'); return }
    setPayOpen(true)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Sale"
        help="Tap items to build a cart, apply a discount if you need one, then take payment."
        actions={
          <>
            <Button variant="outline" onClick={() => setDraftsOpen(true)}><FileClock /> Drafts{drafts.length > 0 && <span className="tabular rounded-full bg-primary-soft px-1.5 text-xs text-primary">{drafts.length}</span>}</Button>
            <span aria-live="polite" className="tabular inline-flex h-10 items-center gap-2 rounded-lg bg-muted px-4 text-[15px] font-medium text-muted-foreground">
              <span className="size-2 rounded-full bg-success" /> {formatMoney(total, { compact: true })} expected
            </span>
          </>
        }
      />

      {completed ? (
        <div className="mx-auto max-w-lg space-y-4">
          <div className="flex items-start gap-3 rounded-2xl border border-success/25 bg-success/10 p-4">
            <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" />
            <div>
              <p className="text-[15px] font-semibold">Sale recorded</p>
              <p className="text-[13px] text-muted-foreground">Stock is updated and the sale is in Transactions. Print or download the receipt below.</p>
            </div>
          </div>
          <ReceiptWithActions sale={completed} extra={<Button className="ml-auto" onClick={() => setCompleted(null)}><Plus /> New sale</Button>} />
        </div>
      ) : (
        <SplitPanels
          left={<ItemPicker products={products.data} loading={products.isLoading} error={products.error} onRetry={() => void products.refetch()} onAdd={addItem} />}
          right={
            <CartPanel
              lines={lines}
              totals={lines.length === 0 ? undefined : totals.data}
              discount={discountDraft}
              onDiscountChange={setDiscountDraft}
              promotions={lines.length === 0 ? [] : live}
              promotionId={promotionId}
              onPromotionChange={setPromotionChoice}
              inclusiveTaxIds={inclusiveTaxIds}
              onQuantity={setQuantity}
              onRemove={removeLine}
              onSaveDraft={() => saveDraft('')}
              onClear={resetCart}
              onComplete={startPayment}
            />
          }
        />
      )}

      <PaymentStep open={payOpen} onOpenChange={setPayOpen} total={total} units={units} submitting={sale.isPending} onConfirm={confirm} />
      <DraftsPanel open={draftsOpen} onOpenChange={setDraftsOpen} drafts={drafts} canSave={lines.length > 0} onSave={saveDraft} onResume={resumeDraft} onDelete={deleteDraft} />
    </div>
  )
}
