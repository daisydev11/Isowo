import { useEffect, useMemo } from 'react'
import { FormField, SlideOver } from '@/components/shared'
import { Input, Textarea } from '@/components/ui/input'
import { useAppMutation } from '@/hooks/useAppMutation'
import { createCustomer, updateCustomer, type CustomerInput } from '@/services'
import type { Customer } from '@/types'
import { optional, rules, useFieldForm, type FieldValidators } from './useFieldForm'

type Values = { name: string; phone: string; email: string; address: string; tag: string; notes: string }

const EMPTY: Values = { name: '', phone: '', email: '', address: '', tag: '', notes: '' }
const SUGGESTED_TAGS = ['Regular', 'VIP', 'Wholesale', 'New']

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Leave out to add a new customer. */
  customer?: Customer | null
  /** Field to focus when the panel opens, e.g. "address" from the Add address link. */
  focusField?: keyof Values
}

export function CustomerForm({ open, onOpenChange, customer, focusField }: Props) {
  const editing = Boolean(customer)
  const walkIn = Boolean(customer?.isWalkIn)
  const validators = useMemo<FieldValidators<Values>>(
    () => ({ name: rules.required("the customer's name"), phone: rules.phone, email: rules.email }),
    [],
  )
  const form = useFieldForm<Values>('customer', EMPTY, validators)
  const { reset } = form

  useEffect(() => {
    if (!open) return
    reset(customer ? { name: customer.name, phone: customer.phone ?? '', email: customer.email ?? '', address: customer.address ?? '', tag: customer.tag ?? '', notes: customer.notes ?? '' } : EMPTY)
    if (focusField) window.setTimeout(() => document.getElementById(`customer-${focusField}`)?.focus(), 80)
  }, [open, customer, focusField, reset])

  const save = useAppMutation(
    (input: CustomerInput) => {
      if (!customer) return createCustomer(input)
      // The Walk-in Customer keeps its name, so the name is left out of the change.
      const { name, ...rest } = input
      return updateCustomer(customer.id, walkIn ? rest : { name, ...rest })
    },
    {
      errorTitle: 'Customer not saved',
      success: (saved) => (editing ? { title: 'Customer updated', detail: `Changes to ${saved.name} are saved.` } : { title: 'Customer added', detail: `${saved.name} is now in your customer list.` }),
      onSuccess: () => onOpenChange(false),
    },
  )

  const submit = () => {
    if (!form.validateAll()) return
    const v = form.values
    save.mutate({ name: v.name.trim(), phone: optional(v.phone), email: optional(v.email), address: optional(v.address), tag: walkIn ? customer?.tag : optional(v.tag), notes: optional(v.notes) })
  }

  return (
    <SlideOver
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Edit customer' : 'Add customer'}
      description={editing ? `Update the details you hold for ${customer?.name}.` : 'Save a customer so their purchases and visits are tracked for you.'}
      onSubmit={submit}
      submitLabel={editing ? 'Save changes' : 'Add customer'}
      submitting={save.isPending}
      submitFaded={form.hasErrors}
    >
      <FormField label="Full name" htmlFor={form.id('name')} error={form.errors.name} hint={walkIn ? 'The built-in Walk-in Customer keeps its name.' : undefined}>
        <Input {...form.field('name')} placeholder="e.g. Amaka Johnson" autoComplete="off" disabled={walkIn} autoFocus={!focusField && !walkIn} />
      </FormField>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="Phone (optional)" htmlFor={form.id('phone')} error={form.errors.phone}>
          <Input {...form.field('phone')} type="tel" inputMode="tel" placeholder="+234 803 555 0100" autoComplete="off" />
        </FormField>
        <FormField label="Email (optional)" htmlFor={form.id('email')} error={form.errors.email}>
          <Input {...form.field('email')} type="email" placeholder="name@example.com" autoComplete="off" />
        </FormField>
      </div>
      <FormField label="Address (optional)" htmlFor={form.id('address')} error={form.errors.address}>
        <Input {...form.field('address')} placeholder="12 Market Road, Yaba" autoComplete="off" />
      </FormField>
      <FormField label="Tag (optional)" htmlFor={form.id('tag')} hint="A short label for grouping, shown beside the name.">
        <Input {...form.field('tag')} placeholder="e.g. Regular" maxLength={24} autoComplete="off" />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {SUGGESTED_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => form.set('tag', tag)}
              aria-pressed={form.values.tag === tag}
              className="rounded-full border border-card-border bg-card px-2.5 py-1 text-xs font-medium transition-colors hover:bg-muted aria-pressed:border-primary/30 aria-pressed:bg-primary-soft aria-pressed:text-primary"
            >
              {tag}
            </button>
          ))}
        </div>
      </FormField>
      <FormField label="Notes (optional)" htmlFor={form.id('notes')}>
        <Textarea {...form.field('notes')} rows={3} placeholder="Anything worth remembering, such as sizes or delivery preferences" />
      </FormField>
    </SlideOver>
  )
}
