import { Landmark, Pencil, Plus, Star, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDialog, EmptyState } from '@/components/shared'
import { BankAccountPanel } from '@/components/settings/BankAccountPanel'
import { PaymentProviders } from '@/components/settings/PaymentProviders'
import { SaveFooter, SettingsSection, SettingsShell } from '@/components/settings/SettingsShell'
import { useDraft } from '@/components/settings/useDraft'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { useStoreSettings } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useSession } from '@/hooks/useAuth'
import { updateStoreSettings } from '@/services'
import { PAYMENT_METHOD_LABELS, type BankAccount, type PaymentMethod, type StoreSettings } from '@/types'

const METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]
const METHOD_HINTS: Record<PaymentMethod, string> = {
  cash: 'Notes and coins at the till.', transfer: 'The customer sends money to one of your accounts below.', card: 'Debit or credit card.',
  pos: 'A card tapped or inserted on your POS terminal.', credit: 'The customer pays later. Needs a named customer.',
}

/** Older records hold one account in flat fields; newer ones hold a list. */
function accountsOf(payments: StoreSettings['payments'] | undefined): BankAccount[] {
  if (!payments) return []
  if (payments.bankAccounts) return payments.bankAccounts
  return payments.accountNumber ? [{ id: 'legacy', bankName: payments.bankName, accountName: payments.accountName, accountNumber: payments.accountNumber, isDefault: true }] : []
}

type AccountsChange = { accounts: BankAccount[]; title: string; detail: string }

/** Settings → Payments: ways to pay, transfer accounts and provider connections for the selected store. */
export default function PaymentsSettingsPage() {
  const { store } = useSession()
  const settings = useStoreSettings()
  const accounts = accountsOf(settings.data?.payments)
  const methods = useDraft<PaymentMethod[]>(settings.data?.payments.acceptedMethods ?? [])
  const [panel, setPanel] = useState<{ open: boolean; account: BankAccount | null }>({ open: false, account: null })
  const [removing, setRemoving] = useState<BankAccount | null>(null)

  const saveMethods = useAppMutation((acceptedMethods: PaymentMethod[]) => updateStoreSettings({ payments: { acceptedMethods } }, `Updated ways to pay for ${store.name}`), {
    success: (_data, list) => ({ title: 'Ways to pay saved', detail: `${store.name} accepts ${list.map((m) => PAYMENT_METHOD_LABELS[m].toLowerCase()).join(', ')}.` }),
    errorTitle: 'Ways to pay not saved',
  })
  const saveAccounts = useAppMutation((change: AccountsChange) => {
    const main = change.accounts.find((a) => a.isDefault) ?? change.accounts[0]
    // The flat fields stay in step with the main account for anything that still reads them.
    return updateStoreSettings({ payments: { bankAccounts: change.accounts, bankName: main?.bankName ?? '', accountName: main?.accountName ?? '', accountNumber: main?.accountNumber ?? '' } }, change.title)
  }, {
    success: (_data, change) => ({ title: change.title, detail: change.detail }),
    errorTitle: 'Bank accounts not saved',
    onSuccess: () => { setPanel((p) => ({ ...p, open: false })); setRemoving(null) },
  })

  /** Exactly one account is the main one whenever any exist. */
  const normalise = (list: BankAccount[], mainId?: string): BankAccount[] => {
    const main = mainId ?? list.find((a) => a.isDefault)?.id ?? list[0]?.id
    return list.map((a) => ({ ...a, isDefault: a.id === main }))
  }
  const upsert = (account: BankAccount) => {
    const exists = accounts.some((a) => a.id === account.id)
    const list = exists ? accounts.map((a) => (a.id === account.id ? account : a)) : [...accounts, account]
    saveAccounts.mutate({ accounts: normalise(list, account.isDefault ? account.id : accounts.find((a) => a.isDefault && a.id !== account.id)?.id), title: exists ? 'Bank account saved' : 'Bank account added', detail: `${account.bankName} · ${account.accountNumber} shows at checkout for transfers.` })
  }
  const toggleMethod = (method: PaymentMethod, on: boolean) => methods.set(METHODS.filter((m) => (m === method ? on : methods.draft.includes(m))))

  return (
    <SettingsShell title="Payments" subtitle="How customers pay in this store, and where transfers should go." storeOnly loading={settings.isLoading} error={settings.error} onRetry={() => void settings.refetch()}>
      <div className="space-y-4">
        <SettingsSection
          title="Ways to pay"
          description="Only the ways you tick are offered at checkout."
          footer={<SaveFooter dirty={methods.dirty} saving={saveMethods.isPending} onReset={methods.reset} onSave={() => methods.draft.length > 0 && saveMethods.mutate(methods.draft)} />}
        >
          <ul className="grid gap-3 sm:grid-cols-2">
            {METHODS.map((method) => (
              <li key={method} className="flex items-start gap-3 rounded-xl border border-card-border p-3.5">
                <Checkbox id={`method-${method}`} checked={methods.draft.includes(method)} onCheckedChange={(state) => toggleMethod(method, state === true)} className="mt-0.5" />
                <label htmlFor={`method-${method}`} className="min-w-0">
                  <span className="block text-sm font-semibold">{PAYMENT_METHOD_LABELS[method]}</span>
                  <span className="block text-[13px] leading-5 text-muted-foreground">{METHOD_HINTS[method]}</span>
                </label>
              </li>
            ))}
          </ul>
          {methods.draft.length === 0 && <p role="alert" className="text-[13px] font-medium text-destructive dark:text-red-300">Keep at least one way to pay.</p>}
        </SettingsSection>

        <SettingsSection title="Transfer bank accounts" description="Customers paying by transfer see these at checkout and on their receipt." aside={<Button variant="outline" size="sm" onClick={() => setPanel({ open: true, account: null })}><Plus /> Add account</Button>}>
          {accounts.length === 0 ? (
            <EmptyState size="compact" icon={Landmark} title="No bank account yet" description="Add the account customers should send money to, so cashiers never have to read it out." action={<Button onClick={() => setPanel({ open: true, account: null })}><Plus /> Add account</Button>} />
          ) : (
            <ul className="divide-y divide-border">
              {accounts.map((account) => (
                <li key={account.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"><Landmark className="size-5" /></span>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">{account.bankName}{account.isDefault && <Badge variant="primary"><Star /> Main</Badge>}</p>
                      <p className="tabular text-[13px] text-muted-foreground">{account.accountNumber} · {account.accountName}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {!account.isDefault && <Button variant="ghost" size="sm" onClick={() => saveAccounts.mutate({ accounts: normalise(accounts, account.id), title: 'Main account changed', detail: `${account.bankName} · ${account.accountNumber} is now offered first.` })}>Make main</Button>}
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${account.bankName} account`} onClick={() => setPanel({ open: true, account })}><Pencil /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Remove ${account.bankName} account`} onClick={() => setRemoving(account)}><Trash2 /></Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SettingsSection>

        <PaymentProviders />
      </div>

      <BankAccountPanel open={panel.open} onOpenChange={(open) => setPanel((p) => ({ ...p, open }))} account={panel.account} existing={accounts} saving={saveAccounts.isPending} onSave={upsert} />
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Remove this bank account?"
        description={`${removing?.bankName ?? ''} · ${removing?.accountNumber ?? ''} will no longer show at checkout or on receipts. Past sales are not changed.`}
        confirmLabel="Remove account"
        destructive
        loading={saveAccounts.isPending}
        onConfirm={() => removing && saveAccounts.mutate({ accounts: normalise(accounts.filter((a) => a.id !== removing.id)), title: 'Bank account removed', detail: `${removing.bankName} · ${removing.accountNumber} is off your list.` })}
      />
    </SettingsShell>
  )
}
