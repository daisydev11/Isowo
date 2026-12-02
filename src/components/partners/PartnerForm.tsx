import { useEffect, useMemo, useState } from 'react'
import { optional, rules, useFieldForm, type FieldValidators } from '@/components/customers/useFieldForm'
import { FormField, SlideOver } from '@/components/shared'
import { Input, Textarea } from '@/components/ui/input'
import { SegmentedControl } from '@/components/ui/segmented'
import { useAppMutation } from '@/hooks/useAppMutation'
import { createPartner, updatePartner, type PartnerInput } from '@/services'
import type { Partner, PartnerKind } from '@/types'
import { KIND_LABELS } from './partnerColumns'

type Values = { name: string; contactName: string; phone: string; email: string; address: string; notes: string }
const EMPTY: Values = { name: '', contactName: '', phone: '', email: '', address: '', notes: '' }

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Leave out to add a new partner. */
  partner?: Partner | null
}

export function PartnerForm({ open, onOpenChange, partner }: Props) {
  const editing = Boolean(partner)
  const [kind, setKind] = useState<PartnerKind>('supplier')
  const validators = useMemo<FieldValidators<Values>>(() => ({ name: rules.required('the business name'), phone: rules.phone, email: rules.email }), [])
  const form = useFieldForm<Values>('partner', EMPTY, validators)
  const { reset } = form

  useEffect(() => {
    if (!open) return
    setKind(partner?.kind ?? 'supplier')
    reset(partner ? { name: partner.name, contactName: partner.contactName ?? '', phone: partner.phone ?? '', email: partner.email ?? '', address: partner.address ?? '', notes: partner.notes ?? '' } : EMPTY)
  }, [open, partner, reset])

  const save = useAppMutation((input: PartnerInput) => (partner ? updatePartner(partner.id, input) : createPartner(input)), {
    errorTitle: 'Partner not saved',
    success: (saved) => (editing ? { title: 'Partner updated', detail: `Changes to ${saved.name} are saved.` } : { title: 'Partner added', detail: `${saved.name} is now in your ${KIND_LABELS[saved.kind].toLowerCase()} list.` }),
    onSuccess: () => onOpenChange(false),
  })

  const submit = () => {
    if (!form.validateAll()) return
    const v = form.values
    save.mutate({ name: v.name.trim(), kind, contactName: optional(v.contactName), phone: optional(v.phone), email: optional(v.email), address: optional(v.address), notes: optional(v.notes) })
  }

  return (
    <SlideOver
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Edit partner' : 'Add partner'}
      description={editing ? `Update the details you hold for ${partner?.name}.` : 'Save the businesses you buy from so their details are always to hand.'}
      onSubmit={submit}
      submitLabel={editing ? 'Save changes' : 'Add partner'}
      submitting={save.isPending}
      submitFaded={form.hasErrors}
    >
      <div>
        <p id="partner-kind-label" className="mb-2 text-sm font-semibold">Type</p>
        <SegmentedControl<PartnerKind> size="lg" aria-label="Partner type" value={kind} onValueChange={setKind} options={[{ value: 'supplier', label: 'Supplier' }, { value: 'vendor', label: 'Vendor' }]} />
        <p className="mt-1.5 text-[13px] text-muted-foreground">{kind === 'supplier' ? 'Sells you the goods you stock and resell.' : 'Provides a service to your business, such as delivery or repairs.'}</p>
      </div>
      <FormField label="Business name" htmlFor={form.id('name')} error={form.errors.name}>
        <Input {...form.field('name')} placeholder="e.g. Greenfield Wholesale Ltd" autoComplete="off" autoFocus />
      </FormField>
      <FormField label="Contact person (optional)" htmlFor={form.id('contactName')}>
        <Input {...form.field('contactName')} placeholder="e.g. Emeka Obi" autoComplete="off" />
      </FormField>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="Phone (optional)" htmlFor={form.id('phone')} error={form.errors.phone}>
          <Input {...form.field('phone')} type="tel" inputMode="tel" placeholder="+234 803 555 0100" autoComplete="off" />
        </FormField>
        <FormField label="Email (optional)" htmlFor={form.id('email')} error={form.errors.email}>
          <Input {...form.field('email')} type="email" placeholder="orders@example.com" autoComplete="off" />
        </FormField>
      </div>
      <FormField label="Address (optional)" htmlFor={form.id('address')}>
        <Input {...form.field('address')} placeholder="Shop 14, Trade Fair Complex" autoComplete="off" />
      </FormField>
      <FormField label="Notes (optional)" htmlFor={form.id('notes')}>
        <Textarea {...form.field('notes')} rows={3} placeholder="Payment terms, delivery days, minimum order" />
      </FormField>
    </SlideOver>
  )
}
