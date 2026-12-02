import { Ban, HandCoins, Undo2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { parseAmount } from '@/components/sales/cart'
import { ReceiptWithActions } from '@/components/sales/Receipt'
import { ConfirmDialog, FormField, SlideOver } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { SegmentedControl } from '@/components/ui/segmented'
import { useAppMutation } from '@/hooks/useAppMutation'
import { recordPayment, returnSale, voidSale } from '@/services'
import type { PaymentMethod, Sale } from '@/types'
import { formatDate, formatMoney, formatTime, plural } from '@/utils/format'

type PayMethod = Extract<PaymentMethod, 'cash' | 'transfer' | 'card'>

function RecordPaymentDialog({ sale, open, onOpenChange }: { sale: Sale; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [method, setMethod] = useState<PayMethod>('cash')
  const [amount, setAmount] = useState('')
  const [reference, setReference] = useState('')
  const [error, setError] = useState<string | null>(null)
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (open) { setMethod('cash'); setAmount(String(sale.balance)); setReference(''); setError(null) }
  }, [open, sale.balance])

  const pay = useAppMutation((input: { method: PayMethod; amount: number; reference?: string }) => recordPayment(sale.id, input), {
    success: (s, input) => ({ title: 'Payment recorded', detail: s.balance > 0 ? `${formatMoney(input.amount)} taken on ${s.receiptNo}. ${formatMoney(s.balance)} is still owed.` : `${s.receiptNo} is now paid in full.` }),
    errorTitle: 'Payment not recorded',
    onSuccess: () => onOpenChange(false),
  })
  const check = () => {
    const value = parseAmount(amount)
    if (value <= 0) return 'Enter an amount above zero.'
    if (value > sale.balance) return `Only ${formatMoney(sale.balance)} is owed on this sale.`
    return null
  }
  const submit = () => {
    const problem = check()
    setError(problem)
    if (problem) { field.current?.focus(); return }
    pay.mutate({ method, amount: parseAmount(amount), reference: reference.trim() || undefined })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record a payment</DialogTitle>
          <DialogDescription>{sale.customerName} owes {formatMoney(sale.balance)} on {sale.receiptNo}.</DialogDescription>
        </DialogHeader>
        <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit() }}>
          <SegmentedControl<PayMethod> size="lg" aria-label="Payment method" value={method} onValueChange={setMethod} options={[{ value: 'cash', label: 'Cash' }, { value: 'transfer', label: 'Transfer' }, { value: 'card', label: 'Card' }]} />
          <FormField label="Amount (₦)" htmlFor="payment-amount" error={error}>
            <Input id="payment-amount" ref={field} inputMode="decimal" value={amount} invalid={Boolean(error)} placeholder="e.g. 5000" onChange={(e) => { setAmount(e.target.value); setError(null) }} onBlur={() => setError(check())} />
          </FormField>
          <FormField label="Reference (optional)" htmlFor="payment-reference">
            <Input id="payment-reference" value={reference} placeholder="e.g. transfer narration or POS slip number" onChange={(e) => setReference(e.target.value)} />
          </FormField>
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={pay.isPending}>Record payment</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Slide-over for one sale: its receipt, plus record payment, return and void. */
export function TransactionDetail({ sale, onOpenChange }: { sale: Sale | null; onOpenChange: (open: boolean) => void }) {
  const [paying, setPaying] = useState(false)
  const [closing, setClosing] = useState<'void' | 'return' | null>(null)
  // Keep the last sale on screen while the panel slides shut.
  const last = useRef<Sale | null>(sale)
  if (sale) last.current = sale
  const shown = sale ?? last.current

  const voiding = useAppMutation(voidSale, {
    success: (s) => ({ title: 'Sale voided', detail: `${s.receiptNo} is cancelled and its products are back in stock.` }),
    errorTitle: 'Sale not voided',
    onSuccess: () => setClosing(null),
  })
  const returning = useAppMutation(returnSale, {
    success: (s) => ({ title: 'Sale returned', detail: `${s.receiptNo} is marked returned and its products are back in stock.` }),
    errorTitle: 'Return not recorded',
    onSuccess: () => setClosing(null),
  })
  if (!shown) return null

  const open = shown.status === 'completed'
  const units = shown.items.reduce((sum, i) => sum + i.quantity, 0)
  const footer = open ? (
    <>
      <Button variant="outline" className="text-destructive dark:text-red-300" onClick={() => setClosing('void')}><Ban /> Void</Button>
      <Button variant="outline" onClick={() => setClosing('return')}><Undo2 /> Return</Button>
      {shown.balance > 0 && <Button onClick={() => setPaying(true)}><HandCoins /> Record payment</Button>}
    </>
  ) : undefined

  return (
    <>
      <SlideOver
        wide
        open={sale !== null}
        onOpenChange={onOpenChange}
        title={`Sale ${shown.receiptNo}`}
        description={`${formatDate(shown.createdAt)}, ${formatTime(shown.createdAt)} · ${plural(units, 'item')} · billed by ${shown.billedByName}`}
        footer={footer}
      >
        {!open && (
          <p className="rounded-xl border border-card-border bg-card px-4 py-3 text-[13px] text-muted-foreground">
            This sale was {shown.status === 'voided' ? 'voided' : 'returned'} on {formatDate(shown.updatedAt)}. Its products went back into stock and it no longer counts towards your totals.
          </p>
        )}
        <ReceiptWithActions sale={shown} />
      </SlideOver>

      <RecordPaymentDialog sale={shown} open={paying} onOpenChange={setPaying} />
      <ConfirmDialog
        open={closing !== null}
        onOpenChange={(v) => { if (!v) setClosing(null) }}
        title={closing === 'return' ? 'Return this sale?' : 'Void this sale?'}
        description={
          closing === 'return'
            ? <>Use this when the customer brings everything back. <strong>{shown.receiptNo}</strong> ({formatMoney(shown.total)}) will be marked returned and its products go back into stock. You cannot undo this.</>
            : <>Use this when the sale was entered by mistake. <strong>{shown.receiptNo}</strong> ({formatMoney(shown.total)}) will be cancelled and its products go back into stock. You cannot undo this.</>
        }
        confirmLabel={closing === 'return' ? 'Return sale' : 'Void sale'}
        destructive
        loading={voiding.isPending || returning.isPending}
        onConfirm={() => (closing === 'return' ? returning.mutate(shown.id) : voiding.mutate(shown.id))}
      />
    </>
  )
}
