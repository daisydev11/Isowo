import { useEffect, useState } from 'react'
import { FormField, SlideOver } from '@/components/shared'
import { Input } from '@/components/ui/input'
import { SegmentedControl } from '@/components/ui/segmented'
import { Switch } from '@/components/ui/switch'
import { useAppMutation } from '@/hooks/useAppMutation'
import { createPromotion, updatePromotion, type PromotionInput } from '@/services'
import type { Promotion, PromotionType } from '@/types'
import { dayKey } from '@/utils/date'
import { promotionValue } from './promotionStatus'

interface Values { name: string; code: string; type: PromotionType; value: string; startsOn: string; endsOn: string; active: boolean }
type Errors = Partial<Record<'name' | 'value' | 'endsOn', string>>

const blank: Values = { name: '', code: '', type: 'percent', value: '', startsOn: '', endsOn: '', active: true }
const fromPromotion = (p: Promotion): Values => ({ name: p.name, code: p.code ?? '', type: p.type, value: String(p.value), startsOn: p.startsAt ? dayKey(p.startsAt) : '', endsOn: p.endsAt ? dayKey(p.endsAt) : '', active: p.active })

function validate(values: Values): Errors {
  const errors: Errors = {}
  const value = Number(values.value.replace(/[,₦%\s]/g, ''))
  if (!values.name.trim()) errors.name = 'Give the promotion a name.'
  if (values.value.trim() === '' || Number.isNaN(value) || value <= 0) errors.value = values.type === 'percent' ? 'Enter a percentage above zero.' : 'Enter an amount above zero.'
  else if (values.type === 'percent' && value > 100) errors.value = 'A percentage cannot be more than 100.'
  if (values.startsOn && values.endsOn && values.endsOn < values.startsOn) errors.endsOn = 'The end date is before the start date.'
  return errors
}

/** Date inputs give a local day; a promotion runs from the start of its first day to the end of its last. */
const toInput = (values: Values): PromotionInput => ({
  name: values.name.trim(), code: values.code.trim().toUpperCase() || undefined, type: values.type, value: Number(values.value.replace(/[,₦%\s]/g, '')), active: values.active,
  startsAt: values.startsOn ? new Date(`${values.startsOn}T00:00:00`).toISOString() : undefined,
  endsAt: values.endsOn ? new Date(`${values.endsOn}T23:59:59`).toISOString() : undefined,
})

export function PromotionFormPanel({ open, onOpenChange, promotion }: { open: boolean; onOpenChange: (open: boolean) => void; promotion: Promotion | null }) {
  const [values, setValues] = useState<Values>(blank)
  const [errors, setErrors] = useState<Errors>({})
  useEffect(() => {
    if (!open) return
    setValues(promotion ? fromPromotion(promotion) : blank)
    setErrors({})
  }, [open, promotion])

  const save = useAppMutation((input: PromotionInput) => (promotion ? updatePromotion(promotion.id, input) : createPromotion(input)), {
    success: (saved) => ({ title: promotion ? 'Promotion updated' : 'Promotion added', detail: `${saved.name} takes ${promotionValue(saved)} at checkout.` }),
    errorTitle: 'Promotion not saved',
    onSuccess: () => onOpenChange(false),
  })

  const patch = (next: Partial<Values>) => setValues((current) => ({ ...current, ...next }))
  const blur = (key: keyof Errors) => setErrors((current) => ({ ...current, [key]: validate(values)[key] }))
  const submit = () => {
    const found = validate(values)
    setErrors(found)
    const first = (Object.keys(found) as (keyof Errors)[])[0]
    if (first) return document.getElementById(`promo-${first}`)?.focus()
    save.mutate(toInput(values))
  }

  return (
    <SlideOver
      open={open}
      onOpenChange={onOpenChange}
      title={promotion ? 'Edit promotion' : 'Add promotion'}
      description="A discount your team can apply to a whole sale at checkout."
      onSubmit={submit}
      submitLabel={promotion ? 'Save changes' : 'Add promotion'}
      submitting={save.isPending}
      submitFaded={!values.name.trim() || !values.value.trim()}
    >
      <FormField label="Promotion name" htmlFor="promo-name" error={errors.name}>
        <Input id="promo-name" value={values.name} onChange={(e) => patch({ name: e.target.value })} onBlur={() => blur('name')} placeholder="e.g. Detty December sale" invalid={Boolean(errors.name)} autoComplete="off" />
      </FormField>
      <FormField label="Code (optional)" htmlFor="promo-code" hint="A short word customers can quote, shown on the receipt.">
        <Input id="promo-code" value={values.code} onChange={(e) => patch({ code: e.target.value.toUpperCase() })} placeholder="e.g. DETTY10" autoComplete="off" className="uppercase placeholder:normal-case" />
      </FormField>
      <div>
        <p className="mb-2 text-sm font-medium">Discount type</p>
        <SegmentedControl aria-label="Discount type" size="lg" value={values.type} onValueChange={(type) => { patch({ type }); setErrors((current) => ({ ...current, value: undefined })) }} options={[{ value: 'percent', label: 'Percentage' }, { value: 'amount', label: 'Fixed amount' }]} />
      </div>
      <FormField label={values.type === 'percent' ? 'Percentage off' : 'Amount off'} htmlFor="promo-value" error={errors.value} hint={values.type === 'percent' ? 'Taken off the sale subtotal.' : 'Taken off the sale subtotal, never more than the subtotal itself.'}>
        <Input id="promo-value" value={values.value} onChange={(e) => patch({ value: e.target.value })} onBlur={() => blur('value')} placeholder={values.type === 'percent' ? 'e.g. 10' : 'e.g. 1,500'} inputMode="decimal" invalid={Boolean(errors.value)} leading={<span className="text-[15px]">{values.type === 'percent' ? '%' : '₦'}</span>} />
      </FormField>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="Starts (optional)" htmlFor="promo-startsOn" hint="Blank starts it today.">
          <Input id="promo-startsOn" type="date" value={values.startsOn} onChange={(e) => patch({ startsOn: e.target.value })} placeholder="yyyy-mm-dd" />
        </FormField>
        <FormField label="Ends (optional)" htmlFor="promo-endsOn" error={errors.endsOn} hint="Blank keeps it running.">
          <Input id="promo-endsOn" type="date" value={values.endsOn} onChange={(e) => patch({ endsOn: e.target.value })} onBlur={() => blur('endsOn')} placeholder="yyyy-mm-dd" invalid={Boolean(errors.endsOn)} />
        </FormField>
      </div>
      <label htmlFor="promo-active" className="flex items-center justify-between gap-4 rounded-xl border border-card-border bg-card p-4">
        <span>
          <span className="block text-[15px] font-semibold">Available at checkout</span>
          <span className="mt-0.5 block text-[13px] text-muted-foreground">Switch off to pause the promotion without losing it.</span>
        </span>
        <Switch id="promo-active" checked={values.active} onCheckedChange={(active) => patch({ active })} />
      </label>
    </SlideOver>
  )
}
