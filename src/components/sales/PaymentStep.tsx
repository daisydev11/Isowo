import { Banknote, CreditCard, Landmark, UserPlus, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { FormField, MoneyText, SlideOver } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useCustomers } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { createCustomer } from '@/services'
import type { PaymentMethod } from '@/types'
import { cn } from '@/utils/cn'
import { formatMoney, plural } from '@/utils/format'
import { PAYMENT_STATUS_LABELS, parseAmount, paymentStatusOf } from './cart'

export interface PaymentChoice {
  customerId: string | undefined
  paymentMethod: PaymentMethod
  amountPaid: number
  note?: string
}

export interface PaymentStepProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  total: number
  units: number
  submitting: boolean
  onConfirm: (choice: PaymentChoice) => void
}

const METHODS: { value: PaymentMethod; label: string; icon: typeof Banknote }[] = [
  { value: 'cash', label: 'Cash', icon: Banknote },
  { value: 'transfer', label: 'Transfer', icon: Landmark },
  { value: 'card', label: 'Card', icon: CreditCard },
]
const STATUS_VARIANT = { paid: 'success', partial: 'warning', unpaid: 'danger-soft' } as const

/** The step between the cart and the receipt: who is buying, how they pay and how much they pay now. */
export function PaymentStep({ open, onOpenChange, total, units, submitting, onConfirm }: PaymentStepProps) {
  const customers = useCustomers({ archived: false })
  const walkIn = customers.data?.find((c) => c.isWalkIn)
  const [customerId, setCustomerId] = useState<string | undefined>()
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [amountError, setAmountError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const [newPhone, setNewPhone] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)
  const amountRef = useRef<HTMLInputElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)

  // Start each payment from a clean slate: walk-in, cash, paid in full.
  useEffect(() => {
    if (!open) return
    setCustomerId(undefined); setMethod('cash'); setAmount(String(total)); setNote(''); setAmountError(null); setAdding(false); setNewName(''); setNewPhone(''); setNameError(null)
  }, [open, total])

  const selectedId = customerId ?? walkIn?.id
  const isWalkIn = !selectedId || selectedId === walkIn?.id
  const paid = Math.min(parseAmount(amount), total)
  const change = method === 'cash' ? Math.max(0, parseAmount(amount) - total) : 0
  const status = paymentStatusOf(total, paid)

  const addCustomer = useAppMutation(createCustomer, {
    success: (c) => ({ title: 'Customer saved', detail: `${c.name} is on this sale and in your customer list.` }),
    errorTitle: 'Customer not saved',
    onSuccess: (c) => { setCustomerId(c.id); setAmountError(null); setAdding(false); setNewName(''); setNewPhone('') },
  })
  const saveCustomer = () => {
    if (newName.trim().length < 2) { setNameError('Enter the customer\'s name.'); nameRef.current?.focus(); return }
    addCustomer.mutate({ name: newName.trim(), phone: newPhone.trim() || undefined })
  }

  const check = (): string | null => {
    if (amount.trim() !== '' && !/^\d[\d,]*(\.\d+)?$/.test(amount.trim())) return 'Enter the amount in figures, for example 5000.'
    if (paid < total && isWalkIn) return 'A walk-in sale must be paid in full. Choose or add a customer to take part payment.'
    return null
  }
  const submit = () => {
    const error = check()
    setAmountError(error)
    if (error) { amountRef.current?.focus(); return }
    onConfirm({ customerId: selectedId, paymentMethod: method, amountPaid: paid, note: note.trim() || undefined })
  }

  return (
    <SlideOver open={open} onOpenChange={onOpenChange} title="Take payment" description={`${plural(units, 'item')} in this sale`} onSubmit={submit} submitLabel="Confirm sale" submitting={submitting}>
      <div className="flex items-center justify-between rounded-xl border border-primary/15 bg-primary-soft/60 px-4 py-3.5">
        <span className="text-sm font-medium">Total to charge</span>
        <MoneyText value={total} className="text-xl font-bold" />
      </div>

      <FormField label="Customer" htmlFor="sale-customer" hint={isWalkIn ? 'Leave as walk-in when you do not need their details.' : undefined}>
        <div className="flex gap-2">
          <Select value={selectedId ?? ''} onValueChange={(id) => { setCustomerId(id); setAmountError(null) }} disabled={customers.isLoading}>
            <SelectTrigger id="sale-customer"><SelectValue placeholder={customers.isLoading ? 'Loading customers...' : 'Choose a customer'} /></SelectTrigger>
            <SelectContent>
              {customers.data?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" className="h-11 w-11 shrink-0" aria-label={adding ? 'Cancel new customer' : 'Add a new customer'} onClick={() => setAdding((v) => !v)}>{adding ? <X /> : <UserPlus />}</Button>
        </div>
      </FormField>

      {adding && (
        <div className="space-y-4 rounded-xl border border-card-border bg-card p-4">
          <p className="text-sm font-semibold">New customer</p>
          <FormField label="Name" htmlFor="quick-customer-name" error={nameError}>
            <Input id="quick-customer-name" ref={nameRef} value={newName} invalid={Boolean(nameError)} placeholder="e.g. Ngozi Eze" autoFocus onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); saveCustomer() } }} onChange={(e) => { setNewName(e.target.value); setNameError(null) }} onBlur={() => setNameError(newName.trim().length > 0 && newName.trim().length < 2 ? 'Enter the customer\'s name.' : null)} />
          </FormField>
          <FormField label="Phone (optional)" htmlFor="quick-customer-phone">
            <Input id="quick-customer-phone" type="tel" value={newPhone} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); saveCustomer() } }} placeholder="e.g. 0803 123 4567" onChange={(e) => setNewPhone(e.target.value)} />
          </FormField>
          <Button variant="secondary" className="w-full" loading={addCustomer.isPending} onClick={saveCustomer}><UserPlus /> Save and use this customer</Button>
        </div>
      )}

      <div>
        <p id="pay-method-label" className="mb-2 text-sm font-semibold">Payment method</p>
        <div role="radiogroup" aria-labelledby="pay-method-label" className="grid grid-cols-3 gap-2">
          {METHODS.map((m) => (
            <button key={m.value} type="button" role="radio" aria-checked={method === m.value} onClick={() => setMethod(m.value)}
              className={cn('flex h-[68px] flex-col items-center justify-center gap-1.5 rounded-xl border text-sm font-medium transition-colors duration-150', method === m.value ? 'border-primary bg-primary-soft text-primary' : 'border-card-border bg-background hover:bg-muted/60')}>
              <m.icon className="size-5" /> {m.label}
            </button>
          ))}
        </div>
      </div>

      <FormField label="Amount paid now (₦)" htmlFor="sale-amount" error={amountError} hint={change > 0 ? `Give ${formatMoney(change)} change.` : paid < total ? `${formatMoney(total - paid)} will stay on the customer's account.` : undefined}>
        <Input id="sale-amount" ref={amountRef} inputMode="decimal" value={amount} invalid={Boolean(amountError)} placeholder="e.g. 5000" aria-describedby={amountError ? 'sale-amount-error' : undefined} onChange={(e) => { setAmount(e.target.value); setAmountError(null) }} onBlur={() => setAmountError(check())} />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => { setAmount(String(total)); setAmountError(null) }}>Full amount</Button>
          <Button variant="outline" size="sm" onClick={() => { setAmount(String(Math.round(total / 2))); setAmountError(null) }}>Half</Button>
          <Button variant="outline" size="sm" onClick={() => { setAmount('0'); setAmountError(null) }}>Pay later</Button>
          <Badge variant={STATUS_VARIANT[status]} shape="pill" className="ml-auto">{PAYMENT_STATUS_LABELS[status]}</Badge>
        </div>
      </FormField>

      <FormField label="Notes (optional)" htmlFor="sale-note">
        <Textarea id="sale-note" value={note} placeholder="Anything worth remembering about this sale" onChange={(e) => setNote(e.target.value)} />
      </FormField>
    </SlideOver>
  )
}
