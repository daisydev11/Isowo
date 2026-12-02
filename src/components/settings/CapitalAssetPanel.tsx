import { useEffect, useState } from 'react'
import { FormField, SlideOver } from '@/components/shared'
import { Input, Textarea } from '@/components/ui/input'
import { useAppMutation } from '@/hooks/useAppMutation'
import { addCapitalAsset } from '@/services'
import type { CapitalAsset } from '@/types'
import { dayKey } from '@/utils/date'
import { formatMoney } from '@/utils/format'
import { useValidation, type Rules } from './useDraft'

interface Values { name: string; amount: string; date: string; note: string }

const RULES: Rules<Values> = {
  name: (v) => (v.name.trim().length < 2 ? 'Enter a name' : null),
  amount: (v) => (Number(v.amount) > 0 ? null : 'Enter an amount above ₦0'),
  date: (v) => (!v.date ? 'Choose a date' : v.date > dayKey(new Date()) ? 'The date cannot be in the future' : null),
}

export interface CapitalAssetPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  kind: CapitalAsset['kind']
}

/** Record money put into the business, or something the business owns. */
export function CapitalAssetPanel({ open, onOpenChange, kind }: CapitalAssetPanelProps) {
  const [values, setValues] = useState<Values>({ name: '', amount: '', date: dayKey(new Date()), note: '' })
  const form = useValidation(values, RULES, 'capital')
  useEffect(() => {
    if (!open) return
    setValues({ name: '', amount: '', date: dayKey(new Date()), note: '' })
    form.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, kind])
  const add = useAppMutation(addCapitalAsset, {
    success: (entry) => ({ title: entry.kind === 'capital' ? 'Capital recorded' : 'Asset added', detail: `${entry.name}, ${formatMoney(entry.amount)}.` }),
    errorTitle: kind === 'capital' ? 'Capital not recorded' : 'Asset not added',
    onSuccess: () => onOpenChange(false),
  })
  const submit = () => {
    if (!form.check()) return
    add.mutate({ kind, name: values.name.trim(), amount: Number(values.amount), date: new Date(`${values.date}T12:00:00`).toISOString(), note: values.note.trim() || undefined })
  }
  const capital = kind === 'capital'
  const input = (key: 'name' | 'amount' | 'date') => ({
    id: form.id(key), value: values[key], invalid: Boolean(form.error(key)), onBlur: form.blur(key),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValues({ ...values, [key]: e.target.value }),
  })

  return (
    <SlideOver
      open={open}
      onOpenChange={onOpenChange}
      title={capital ? 'Record capital' : 'Add an asset'}
      description={capital ? 'Money you or a partner put into the business, such as your opening capital.' : 'Something the business owns and keeps using, such as a fridge, a generator or a shop fitting.'}
      onSubmit={submit}
      submitLabel={capital ? 'Record capital' : 'Add asset'}
      submitting={add.isPending}
      submitFaded={!values.name.trim() || !values.amount}
    >
      <FormField label={capital ? 'Where did it come from?' : 'Asset name'} htmlFor={form.id('name')} error={form.error('name')}>
        <Input {...input('name')} placeholder={capital ? 'e.g. Opening capital from savings' : 'e.g. Chest freezer'} autoFocus />
      </FormField>
      <FormField label={capital ? 'Amount (₦)' : 'What it cost (₦)'} htmlFor={form.id('amount')} error={form.error('amount')}>
        <Input {...input('amount')} type="number" min={0} step="0.01" inputMode="decimal" placeholder="e.g. 250000" />
      </FormField>
      <FormField label={capital ? 'Date put in' : 'Date bought'} htmlFor={form.id('date')} error={form.error('date')}>
        <Input {...input('date')} type="date" max={dayKey(new Date())} />
      </FormField>
      <FormField label="Note" htmlFor="capital-note" hint="Optional.">
        <Textarea id="capital-note" value={values.note} onChange={(e) => setValues({ ...values, note: e.target.value })} placeholder={capital ? 'e.g. Paid into the business account' : 'e.g. Bought second-hand, serial number on the back'} rows={3} />
      </FormField>
    </SlideOver>
  )
}
