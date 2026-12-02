import { useEffect, useState } from 'react'
import { FormField, SlideOver } from '@/components/shared'
import { Input } from '@/components/ui/input'
import type { BankAccount } from '@/types'
import { newId } from '@/utils/id'
import { ToggleRow } from './SettingsShell'
import { useValidation, type Rules } from './useDraft'

type Values = Omit<BankAccount, 'id'>
const EMPTY: Values = { bankName: '', accountName: '', accountNumber: '', isDefault: false }

export interface BankAccountPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  account?: BankAccount | null
  existing: BankAccount[]
  saving?: boolean
  onSave: (account: BankAccount) => void
}

/** Add or edit an account customers can transfer to. */
export function BankAccountPanel({ open, onOpenChange, account, existing, saving, onSave }: BankAccountPanelProps) {
  const [values, setValues] = useState<Values>(EMPTY)
  const rules: Rules<Values> = {
    bankName: (v) => (v.bankName.trim().length < 2 ? 'Enter the name of the bank' : null),
    accountName: (v) => (v.accountName.trim().length < 2 ? 'Enter the name on the account' : null),
    accountNumber: (v) => {
      if (!/^\d{10}$/.test(v.accountNumber)) return 'Enter the 10-digit account number'
      return existing.some((a) => a.id !== account?.id && a.accountNumber === v.accountNumber) ? 'This account number is already on your list' : null
    },
  }
  const form = useValidation(values, rules, 'bank')
  useEffect(() => {
    if (!open) return
    setValues(account ? { bankName: account.bankName, accountName: account.accountName, accountNumber: account.accountNumber, isDefault: account.isDefault } : { ...EMPTY, isDefault: existing.length === 0 })
    form.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, account])

  const submit = () => {
    if (!form.check()) return
    onSave({ id: account?.id ?? newId(), bankName: values.bankName.trim(), accountName: values.accountName.trim(), accountNumber: values.accountNumber, isDefault: values.isDefault })
  }
  const onlyAccount = existing.filter((a) => a.id !== account?.id).length === 0

  return (
    <SlideOver
      open={open}
      onOpenChange={onOpenChange}
      title={account ? 'Edit bank account' : 'Add a bank account'}
      description="Shown to the customer at checkout and on the receipt when they pay by transfer."
      onSubmit={submit}
      submitLabel={account ? 'Save account' : 'Add account'}
      submitting={saving}
      submitFaded={!values.bankName.trim() || !values.accountName.trim() || !values.accountNumber}
    >
      <FormField label="Bank" htmlFor={form.id('bankName')} error={form.error('bankName')}>
        <Input id={form.id('bankName')} value={values.bankName} onChange={(e) => setValues({ ...values, bankName: e.target.value })} onBlur={form.blur('bankName')} invalid={Boolean(form.error('bankName'))} placeholder="e.g. Zenith Bank" autoFocus />
      </FormField>
      <FormField label="Account name" htmlFor={form.id('accountName')} error={form.error('accountName')}>
        <Input id={form.id('accountName')} value={values.accountName} onChange={(e) => setValues({ ...values, accountName: e.target.value })} onBlur={form.blur('accountName')} invalid={Boolean(form.error('accountName'))} placeholder="e.g. Amaka Stores Ltd" />
      </FormField>
      <FormField label="Account number" htmlFor={form.id('accountNumber')} error={form.error('accountNumber')} hint="10 digits, with no spaces.">
        <Input id={form.id('accountNumber')} inputMode="numeric" maxLength={10} value={values.accountNumber} onChange={(e) => setValues({ ...values, accountNumber: e.target.value.replace(/\D/g, '') })} onBlur={form.blur('accountNumber')} invalid={Boolean(form.error('accountNumber'))} placeholder="e.g. 0123456789" />
      </FormField>
      <ToggleRow id="bank-default" label="Use as the main account" description={onlyAccount ? 'Your only account is always the main one.' : 'The main account is offered first at checkout.'} checked={values.isDefault || onlyAccount} disabled={onlyAccount} onCheckedChange={(isDefault) => setValues({ ...values, isDefault })} />
    </SlideOver>
  )
}
