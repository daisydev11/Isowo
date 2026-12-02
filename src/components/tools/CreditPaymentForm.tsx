import { useEffect, useRef, useState } from 'react'
import { FormField, MoneyText, SlideOver } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAppMutation } from '@/hooks/useAppMutation'
import { recordPayment } from '@/services'
import { PAYMENT_METHOD_LABELS, type PaymentMethod, type Sale } from '@/types'
import { cn } from '@/utils/cn'
import { formatDate, formatMoney } from '@/utils/format'

export const CREDIT_TERM_DAYS = 30
const DAY = 86_400_000

/** Days until a credit sale falls due. Negative once it is overdue. */
export function daysLeft(sale: Sale): number {
  return CREDIT_TERM_DAYS - Math.floor((Date.now() - new Date(sale.createdAt).getTime()) / DAY)
}

export function DueBadge({ days }: { days: number }) {
  if (days < 0) return <Badge variant="danger-soft">Overdue by {-days}d</Badge>
  if (days <= 7) return <Badge variant="warning">{days === 0 ? 'Due today' : `Due in ${days}d`}</Badge>
  return <Badge variant="neutral">Due in {days}d</Badge>
}

const METHODS: PaymentMethod[] = ['cash', 'transfer', 'pos', 'card']

export function CreditPaymentForm({ customerName, sales, open, onOpenChange }: { customerName: string; sales: Sale[]; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [saleId, setSaleId] = useState('')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [reference, setReference] = useState('')
  const [touched, setTouched] = useState(false)
  const amountRef = useRef<HTMLInputElement>(null)
  const sale = sales.find((s) => s.id === saleId)

  const pick = (id: string) => {
    setSaleId(id)
    setAmount(String(sales.find((s) => s.id === id)?.balance ?? ''))
  }
  useEffect(() => {
    if (!open) return
    pick(sales[0]?.id ?? '')
    setMethod('cash')
    setReference('')
    setTouched(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const value = Number(amount)
  const error = !sale ? 'Choose a sale' : !amount || value <= 0 ? 'Enter an amount above zero' : value > sale.balance ? `The most still owed is ${formatMoney(sale.balance)}` : null
  const save = useAppMutation((input: { saleId: string; amount: number; method: PaymentMethod; reference?: string }) => recordPayment(input.saleId, input), {
    success: (updated, input) => ({ title: 'Payment recorded', detail: updated.balance > 0 ? `${formatMoney(input.amount)} from ${customerName}. ${formatMoney(updated.balance)} still owed on ${updated.receiptNo}.` : `${formatMoney(input.amount)} from ${customerName}. ${updated.receiptNo} is fully paid.` }),
    errorTitle: 'Payment not recorded',
    onSuccess: () => onOpenChange(false),
  })
  const submit = () => {
    setTouched(true)
    if (error || !sale) { amountRef.current?.focus(); return }
    save.mutate({ saleId: sale.id, amount: value, method, reference: reference.trim() || undefined })
  }

  return (
    <SlideOver open={open} onOpenChange={onOpenChange} title="Record payment" description={`Money received from ${customerName} against a sale they still owe on.`} onSubmit={submit} submitLabel="Record payment" submitting={save.isPending} submitFaded={Boolean(error)}>
      <div>
        <p className="mb-2 text-sm font-semibold">Sale</p>
        <div role="radiogroup" aria-label="Sale" className="space-y-2">
          {sales.map((s) => (
            <button key={s.id} type="button" role="radio" aria-checked={s.id === saleId} onClick={() => pick(s.id)} className={cn('flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors', s.id === saleId ? 'border-primary bg-primary-soft' : 'border-card-border bg-card hover:bg-muted/60')}>
              <span className="min-w-0">
                <span className="tabular block font-semibold">{s.receiptNo}</span>
                <span className="block text-[13px] text-muted-foreground">{formatDate(s.createdAt)} · paid {formatMoney(s.amountPaid, { compact: true })} of {formatMoney(s.total, { compact: true })}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1"><MoneyText value={s.balance} className="font-semibold" /><DueBadge days={daysLeft(s)} /></span>
            </button>
          ))}
        </div>
      </div>
      <FormField label="Amount received (₦)" htmlFor="credit-amount" error={touched ? error : null} hint={sale ? `Owed on this sale: ${formatMoney(sale.balance)}` : undefined}>
        <Input ref={amountRef} id="credit-amount" type="number" min={0} inputMode="decimal" placeholder="e.g. 5000" value={amount} invalid={touched && Boolean(error)} onBlur={() => setTouched(true)} onChange={(e) => setAmount(e.target.value)} />
      </FormField>
      <FormField label="Paid by" htmlFor="credit-method">
        <Select value={method} onValueChange={(v) => setMethod(v as PaymentMethod)}>
          <SelectTrigger id="credit-method"><SelectValue placeholder="Choose a payment method" /></SelectTrigger>
          <SelectContent>{METHODS.map((m) => <SelectItem key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</SelectItem>)}</SelectContent>
        </Select>
      </FormField>
      <FormField label="Reference (optional)" htmlFor="credit-reference">
        <Input id="credit-reference" placeholder="e.g. transfer ID or teller number" value={reference} onChange={(e) => setReference(e.target.value)} />
      </FormField>
    </SlideOver>
  )
}
