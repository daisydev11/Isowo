import { useEffect, useState } from 'react'
import { FormField, SlideOver } from '@/components/shared'
import { Input } from '@/components/ui/input'
import { SegmentedControl } from '@/components/ui/segmented'
import { Switch } from '@/components/ui/switch'
import { useAppMutation } from '@/hooks/useAppMutation'
import { createTaxRate, updateTaxRate, type TaxRateInput } from '@/services'
import type { TaxRate } from '@/types'

interface FormState {
  name: string
  rate: string
  mode: 'added' | 'included'
  active: boolean
}

const blank: FormState = { name: '', rate: '', mode: 'added', active: true }

function validate(form: FormState, others: TaxRate[]): { name?: string; rate?: string } {
  const errors: { name?: string; rate?: string } = {}
  const rate = Number(form.rate)
  if (form.name.trim().length < 2) errors.name = 'Give the rate a name, such as VAT.'
  else if (others.some((t) => t.name.toLowerCase() === form.name.trim().toLowerCase())) errors.name = 'Another rate already uses this name.'
  if (!form.rate.trim() || !Number.isFinite(rate)) errors.rate = 'Enter a percentage.'
  else if (rate <= 0 || rate > 100) errors.rate = 'The percentage must be above 0 and no more than 100.'
  return errors
}

export interface TaxRatePanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  rate?: TaxRate | null
  existing: TaxRate[]
  storeName: string
}

export function TaxRatePanel({ open, onOpenChange, rate, existing, storeName }: TaxRatePanelProps) {
  const [form, setForm] = useState<FormState>(blank)
  const [touched, setTouched] = useState<{ name?: boolean; rate?: boolean }>({})

  useEffect(() => {
    if (!open) return
    setForm(rate ? { name: rate.name, rate: String(rate.rate), mode: rate.inclusive ? 'included' : 'added', active: rate.active } : blank)
    setTouched({})
  }, [open, rate])

  const errors = validate(form, existing.filter((t) => t.id !== rate?.id))
  const save = useAppMutation((input: TaxRateInput) => (rate ? updateTaxRate(rate.id, input) : createTaxRate(input)), {
    success: (saved) => ({ title: rate ? 'Tax rate updated' : 'Tax rate added', detail: `${saved.name} at ${saved.rate}% ${saved.active ? `now applies to ${storeName} sales.` : 'is saved but switched off.'}` }),
    errorTitle: 'Tax rate not saved',
    onSuccess: () => onOpenChange(false),
  })

  const submit = () => {
    setTouched({ name: true, rate: true })
    if (errors.name) return document.getElementById('tax-name')?.focus()
    if (errors.rate) return document.getElementById('tax-rate')?.focus()
    save.mutate({ name: form.name.trim(), rate: Number(form.rate), inclusive: form.mode === 'included', active: form.active })
  }

  return (
    <SlideOver
      open={open}
      onOpenChange={onOpenChange}
      title={rate ? 'Edit tax rate' : 'Add tax rate'}
      description={`Applies to sales made in ${storeName} only.`}
      onSubmit={submit}
      submitLabel={rate ? 'Save changes' : 'Add rate'}
      submitting={save.isPending}
      submitFaded={Boolean(errors.name || errors.rate)}
    >
      <FormField label="Name" htmlFor="tax-name" error={touched.name ? errors.name : undefined} hint="Customers see this name on their receipt.">
        <Input id="tax-name" autoFocus placeholder="e.g. VAT" value={form.name} invalid={Boolean(touched.name && errors.name)} onChange={(e) => setForm({ ...form, name: e.target.value })} onBlur={() => setTouched((t) => ({ ...t, name: true }))} />
      </FormField>
      <FormField label="Percentage (%)" htmlFor="tax-rate" error={touched.rate ? errors.rate : undefined}>
        <Input id="tax-rate" type="number" inputMode="decimal" min="0" max="100" step="0.01" placeholder="7.5" value={form.rate} invalid={Boolean(touched.rate && errors.rate)} onChange={(e) => setForm({ ...form, rate: e.target.value })} onBlur={() => setTouched((t) => ({ ...t, rate: true }))} />
      </FormField>
      <div>
        <p className="mb-2 text-sm font-semibold">How it applies</p>
        <SegmentedControl
          size="lg"
          aria-label="How the tax applies"
          value={form.mode}
          onValueChange={(mode) => setForm({ ...form, mode })}
          options={[{ value: 'added', label: 'Added at checkout' }, { value: 'included', label: 'Already in prices' }]}
        />
        <p className="mt-2 text-[13px] text-muted-foreground">
          {form.mode === 'added' ? 'The tax is worked out on every item and added on top of the sale total.' : 'Your item prices already contain this tax. Checkout shows how much of the total is tax.'}
        </p>
      </div>
      <div className="flex items-center justify-between gap-4 rounded-lg border border-card-border bg-card px-4 py-3">
        <label htmlFor="tax-active" className="min-w-0">
          <span className="block text-sm font-semibold">Charge this rate</span>
          <span className="block text-[13px] text-muted-foreground">Switch off to keep the rate without charging it.</span>
        </label>
        <Switch id="tax-active" checked={form.active} onCheckedChange={(active) => setForm({ ...form, active })} />
      </div>
    </SlideOver>
  )
}
