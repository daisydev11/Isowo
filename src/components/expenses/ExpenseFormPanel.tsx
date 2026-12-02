import { useEffect, useState } from 'react'
import { FormField, SlideOver } from '@/components/shared'
import { Input, Textarea } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useExpenseCategories } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { createExpense, updateExpense, type ExpenseInput } from '@/services'
import { PAYMENT_METHOD_LABELS, type Expense, type PaymentMethod } from '@/types'
import { dayKey } from '@/utils/date'
import { formatMoney } from '@/utils/format'
import { todayKey } from './expenseFilters'
import { ReceiptField, type Receipt } from './ReceiptField'

/** Spending is never "on credit" from the customer's side, so that method is left out. */
const METHODS: PaymentMethod[] = ['cash', 'transfer', 'card', 'pos']

interface FormState {
  description: string
  categoryId: string
  amount: string
  paymentMethod: PaymentMethod
  date: string
  note: string
  receipt: Receipt | null
}

type FieldKey = 'description' | 'categoryId' | 'amount' | 'date'
const FIELD_ORDER: FieldKey[] = ['description', 'categoryId', 'amount', 'date']

const blank = (): FormState => ({ description: '', categoryId: '', amount: '', paymentMethod: 'cash', date: todayKey(), note: '', receipt: null })

function fromExpense(expense: Expense): FormState {
  return {
    description: expense.description, categoryId: expense.categoryId, amount: String(expense.amount), paymentMethod: expense.paymentMethod,
    date: dayKey(expense.date), note: expense.note ?? '',
    receipt: expense.receiptUrl ? { name: expense.receiptName ?? 'Receipt', url: expense.receiptUrl } : null,
  }
}

function validate(form: FormState): Partial<Record<FieldKey, string>> {
  const errors: Partial<Record<FieldKey, string>> = {}
  const amount = Number(form.amount)
  if (form.description.trim().length < 2) errors.description = 'Say what the money was spent on.'
  if (!form.categoryId) errors.categoryId = 'Choose a category.'
  if (!form.amount.trim() || !Number.isFinite(amount) || amount <= 0) errors.amount = 'Enter an amount above zero.'
  if (!form.date) errors.date = 'Choose the day the money was spent.'
  else if (form.date > todayKey()) errors.date = 'The date cannot be in the future.'
  return errors
}

export interface ExpenseFormPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Pass an expense to edit it; leave out to record a new one. */
  expense?: Expense | null
}

export function ExpenseFormPanel({ open, onOpenChange, expense }: ExpenseFormPanelProps) {
  const categories = useExpenseCategories()
  const [form, setForm] = useState<FormState>(blank)
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({})

  useEffect(() => {
    if (!open) return
    setForm(expense ? fromExpense(expense) : blank())
    setTouched({})
  }, [open, expense])

  const errors = validate(form)
  const methods = METHODS.includes(form.paymentMethod) ? METHODS : [...METHODS, form.paymentMethod]
  const shown = (key: FieldKey) => (touched[key] ? errors[key] : undefined)
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }))
  const touch = (key: FieldKey) => setTouched((current) => ({ ...current, [key]: true }))

  const save = useAppMutation(
    (input: ExpenseInput) => (expense ? updateExpense(expense.id, input) : createExpense(input)),
    {
      success: (saved) => ({ title: expense ? 'Expense updated' : 'Expense recorded', detail: `${saved.description} · ${formatMoney(saved.amount)}` }),
      errorTitle: 'Expense not saved',
      onSuccess: () => onOpenChange(false),
    },
  )

  const submit = () => {
    setTouched({ description: true, categoryId: true, amount: true, date: true })
    const firstInvalid = FIELD_ORDER.find((key) => errors[key])
    if (firstInvalid) {
      document.getElementById(`expense-${firstInvalid}`)?.focus()
      return
    }
    save.mutate({
      description: form.description.trim(), categoryId: form.categoryId, amount: Math.round(Number(form.amount) * 100) / 100,
      paymentMethod: form.paymentMethod, date: form.date, note: form.note.trim() || undefined,
      receiptName: form.receipt?.name, receiptUrl: form.receipt?.url,
    })
  }

  return (
    <SlideOver
      open={open}
      onOpenChange={onOpenChange}
      title={expense ? 'Edit expense' : 'Add expense'}
      description="Record money the business spent, so profit shows what is truly left."
      onSubmit={submit}
      submitLabel={expense ? 'Save changes' : 'Save expense'}
      submitting={save.isPending}
      submitFaded={Object.keys(errors).length > 0}
    >
      <FormField label="Description" htmlFor="expense-description" error={shown('description')}>
        <Input id="expense-description" placeholder="e.g. Generator fuel" value={form.description} invalid={Boolean(shown('description'))} onChange={(e) => set('description', e.target.value)} onBlur={() => touch('description')} autoFocus />
      </FormField>
      <FormField label="Category" htmlFor="expense-categoryId" error={shown('categoryId')}>
        <Select value={form.categoryId} onValueChange={(value) => { set('categoryId', value); touch('categoryId') }}>
          <SelectTrigger id="expense-categoryId" invalid={Boolean(shown('categoryId'))}><SelectValue placeholder={categories.isLoading ? 'Loading categories…' : 'Choose a category'} /></SelectTrigger>
          <SelectContent>
            {(categories.data ?? []).map((category) => <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </FormField>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="Amount (₦)" htmlFor="expense-amount" error={shown('amount')}>
          <Input id="expense-amount" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0.00" value={form.amount} invalid={Boolean(shown('amount'))} onChange={(e) => set('amount', e.target.value)} onBlur={() => touch('amount')} />
        </FormField>
        <FormField label="Date" htmlFor="expense-date" error={shown('date')}>
          <Input id="expense-date" type="date" max={todayKey()} placeholder="yyyy-mm-dd" value={form.date} invalid={Boolean(shown('date'))} onChange={(e) => set('date', e.target.value)} onBlur={() => touch('date')} />
        </FormField>
      </div>
      <FormField label="Payment method" htmlFor="expense-method">
        <Select value={form.paymentMethod} onValueChange={(value) => set('paymentMethod', value as PaymentMethod)}>
          <SelectTrigger id="expense-method"><SelectValue placeholder="How was it paid?" /></SelectTrigger>
          <SelectContent>
            {methods.map((method) => <SelectItem key={method} value={method}>{PAYMENT_METHOD_LABELS[method]}</SelectItem>)}
          </SelectContent>
        </Select>
      </FormField>
      <ReceiptField value={form.receipt} onChange={(receipt) => set('receipt', receipt)} />
      <FormField label={<>Note <span className="font-normal text-muted-foreground">(optional)</span></>} htmlFor="expense-note">
        <Textarea id="expense-note" placeholder="Anything worth remembering about this expense" value={form.note} onChange={(e) => set('note', e.target.value)} />
      </FormField>
    </SlideOver>
  )
}
