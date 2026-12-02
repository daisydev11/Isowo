import { useEffect, useState } from 'react'
import { FormField, SlideOver } from '@/components/shared'
import { Input, Textarea } from '@/components/ui/input'
import { useAppMutation } from '@/hooks/useAppMutation'
import { createStore, updateStore, type StoreInput } from '@/services'
import type { Store } from '@/types'
import { useValidation, type Rules } from './useDraft'

interface Values { name: string; code: string; address: string; phone: string }
const EMPTY: Values = { name: '', code: '', address: '', phone: '' }

export interface StoreFormPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The store being edited; leave out to add one. */
  store?: Store | null
  existing: Store[]
}

/** Add or edit a store. The code becomes the prefix of staff IDs, e.g. IKJ-001. */
export function StoreFormPanel({ open, onOpenChange, store, existing }: StoreFormPanelProps) {
  const [values, setValues] = useState<Values>(EMPTY)
  const rules: Rules<Values> = {
    name: (v) => {
      const name = v.name.trim().toLowerCase()
      if (name.length < 2) return 'Enter a name for this store'
      return existing.some((s) => s.id !== store?.id && s.name.trim().toLowerCase() === name) ? 'You already have a store with this name' : null
    },
    code: (v) => (v.code && !/^[A-Za-z0-9]{2,4}$/.test(v.code) ? 'Use 2 to 4 letters or numbers' : null),
    phone: (v) => (v.phone.trim() && v.phone.replace(/\D/g, '').length < 7 ? 'Enter a phone number with at least 7 digits' : null),
  }
  const form = useValidation(values, rules, 'store')
  useEffect(() => {
    if (!open) return
    setValues(store ? { name: store.name, code: store.code, address: store.address ?? '', phone: store.phone ?? '' } : EMPTY)
    form.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, store])

  const done = () => onOpenChange(false)
  const create = useAppMutation(createStore, { refreshSession: true, success: (s) => ({ title: 'Store added', detail: `${s.name} is ready. Pick it in the top bar to set it up.` }), errorTitle: 'Store not added', onSuccess: done })
  const update = useAppMutation((input: StoreInput) => updateStore(store?.id ?? '', input), { refreshSession: true, success: (s) => ({ title: 'Store saved', detail: `${s.name} has been updated.` }), errorTitle: 'Store not saved', onSuccess: done })

  const submit = () => {
    if (!form.check()) return
    const input: StoreInput = { name: values.name.trim(), code: values.code.trim().toUpperCase() || undefined, address: values.address.trim() || undefined, phone: values.phone.trim() || undefined }
    if (store) update.mutate({ ...input, code: input.code ?? store.code })
    else create.mutate(input)
  }
  const text = (key: keyof Values) => ({
    id: form.id(key), value: values[key], invalid: Boolean(form.error(key)), onBlur: form.blur(key),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValues({ ...values, [key]: e.target.value }),
  })

  return (
    <SlideOver
      open={open}
      onOpenChange={onOpenChange}
      title={store ? 'Edit store' : 'Add a store'}
      description={store ? 'Change how this branch is named and reached.' : 'A store is one branch or selling point. Each keeps its own stock, sales and staff.'}
      onSubmit={submit}
      submitLabel={store ? 'Save store' : 'Add store'}
      submitting={create.isPending || update.isPending}
      submitFaded={!values.name.trim()}
    >
      <FormField label="Store name" htmlFor={form.id('name')} error={form.error('name')}>
        <Input {...text('name')} placeholder="e.g. Ikeja branch" autoFocus />
      </FormField>
      <FormField label="Short code" htmlFor={form.id('code')} error={form.error('code')} hint="Starts each staff ID in this store, such as IKJ-001. Leave empty and we will make one from the name.">
        <Input {...text('code')} placeholder="e.g. IKJ" maxLength={4} className="uppercase" />
      </FormField>
      <FormField label="Phone number" htmlFor={form.id('phone')} error={form.error('phone')}>
        <Input {...text('phone')} type="tel" placeholder="e.g. 0803 123 4567" />
      </FormField>
      <FormField label="Address" htmlFor="store-address">
        <Textarea id="store-address" value={values.address} onChange={(e) => setValues({ ...values, address: e.target.value })} placeholder="Street, area, city and state" rows={3} />
      </FormField>
    </SlideOver>
  )
}
