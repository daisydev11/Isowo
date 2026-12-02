import { MessageSquareText } from 'lucide-react'
import { useRef } from 'react'
import { FormField } from '@/components/shared'
import { SaveBar } from '@/components/settings/SaveBar'
import { SettingsSection, SettingsShell, ToggleRow } from '@/components/settings/SettingsShell'
import { toNumber, useDraft } from '@/components/settings/useDraft'
import { Input, Textarea } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useStoreSettings } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useSession } from '@/hooks/useAuth'
import { updateStoreSettings } from '@/services'
import type { StoreSettings } from '@/types'
import { cn } from '@/utils/cn'
import { addDays } from '@/utils/date'
import { formatDate, formatMoney } from '@/utils/format'

type Channel = StoreSettings['creditReminders']['channel']
interface Values { enabled: boolean; daysBeforeDue: number; daysAfterDue: number; repeatEveryDays: number; channel: Channel; messageTemplate: string }

const DEFAULT_TEMPLATE = 'Hello {customer}, this is a reminder from {business}. Your balance of {amount} is due on {dueDate}. Thank you.'
const TOKENS = [{ token: '{customer}', label: 'Customer name' }, { token: '{amount}', label: 'Amount owed' }, { token: '{dueDate}', label: 'Due date' }, { token: '{business}', label: 'Business name' }]
const CHANNELS: Record<Channel, string> = { whatsapp: 'WhatsApp', sms: 'Text message (SMS)', email: 'Email' }

/** Settings → Credit reminders: when customers with a balance are reminded, and what the message says. */
export default function CreditRemindersSettingsPage() {
  const { business, store } = useSession()
  const settings = useStoreSettings()
  const c = settings.data?.creditReminders
  const { draft, patch, dirty, reset } = useDraft<Values>({
    enabled: c?.enabled ?? false, daysBeforeDue: c?.daysBeforeDue ?? 2, daysAfterDue: c?.daysAfterDue ?? 3, repeatEveryDays: c?.repeatEveryDays ?? 7,
    channel: c?.channel ?? 'whatsapp', messageTemplate: c?.messageTemplate ?? DEFAULT_TEMPLATE,
  })
  const area = useRef<HTMLTextAreaElement>(null)
  const save = useAppMutation((values: Values) => updateStoreSettings({ creditReminders: values }, `${values.enabled ? 'Turned on' : 'Updated'} credit reminders for ${store.name}`), {
    success: (_data, values) => (values.enabled
      ? { title: 'Credit reminders saved', detail: `Customers hear from you ${values.daysBeforeDue} days before and ${values.daysAfterDue} days after a balance is due.` }
      : { title: 'Credit reminders saved', detail: 'Reminders are off. No customer will be messaged.' }),
    errorTitle: 'Credit reminders not saved',
  })
  const insert = (token: string) => {
    const el = area.current
    const at = el?.selectionStart ?? draft.messageTemplate.length
    patch({ messageTemplate: `${draft.messageTemplate.slice(0, at)}${token}${draft.messageTemplate.slice(el?.selectionEnd ?? at)}` })
    el?.focus()
  }
  const sample: Record<string, string> = { '{customer}': 'Ngozi Eze', '{amount}': formatMoney(18500), '{dueDate}': formatDate(addDays(new Date(), draft.daysBeforeDue)), '{business}': business.name }
  const preview = Object.keys(sample).reduce((text, token) => text.split(token).join(sample[token]), draft.messageTemplate)
  const days = [draft.daysBeforeDue, draft.daysAfterDue, draft.repeatEveryDays]
  const problem =
    days.some((d) => d < 0 || d > 60) ? 'Each number of days must be between 0 and 60.'
    : draft.enabled && draft.messageTemplate.trim().length < 10 ? 'Write a message of at least 10 characters.'
    : draft.messageTemplate.length > 320 ? 'Keep the message to 320 characters.'
    : null
  const off = !draft.enabled
  const number = (id: string, label: string, key: 'daysBeforeDue' | 'daysAfterDue' | 'repeatEveryDays', hint: string) => (
    <FormField label={label} htmlFor={id} hint={hint}>
      <Input id={id} type="number" min={0} max={60} inputMode="numeric" value={draft[key]} onChange={(e) => patch({ [key]: Math.round(toNumber(e.target.value)) })} placeholder="e.g. 2" />
    </FormField>
  )

  return (
    <SettingsShell title="Credit reminders" subtitle="Nudge customers who bought on credit, before and after the money is due." storeOnly loading={settings.isLoading} error={settings.error} onRetry={() => void settings.refetch()}>
      <div className="space-y-4">
        <SettingsSection title="Reminders" description="Isowo sends the message for you, so you do not have to chase each customer.">
          <ToggleRow id="credit-enabled" label="Send credit reminders" description="Only customers with an unpaid balance and a due date are messaged." checked={draft.enabled} onCheckedChange={(enabled) => patch({ enabled })} className="rounded-xl bg-muted/50 p-4" />
        </SettingsSection>

        <SettingsSection title="When reminders go out" description="Counted from the due date on each credit sale.">
          <fieldset disabled={off} className={cn('grid gap-5 sm:grid-cols-2 xl:grid-cols-4', off && 'opacity-60')}>
            {number('credit-before', 'Days before due', 'daysBeforeDue', 'Enter 0 to skip the early reminder.')}
            {number('credit-after', 'Days after due', 'daysAfterDue', 'Enter 0 to skip the late reminder.')}
            {number('credit-repeat', 'Then repeat every (days)', 'repeatEveryDays', 'Enter 0 to remind only once after the due date.')}
            <FormField label="Send by" htmlFor="credit-channel">
              <Select value={draft.channel} onValueChange={(channel) => patch({ channel: channel as Channel })} disabled={off}>
                <SelectTrigger id="credit-channel"><SelectValue placeholder="Choose how to send" /></SelectTrigger>
                <SelectContent>{(Object.keys(CHANNELS) as Channel[]).map((key) => <SelectItem key={key} value={key}>{CHANNELS[key]}</SelectItem>)}</SelectContent>
              </Select>
            </FormField>
          </fieldset>
        </SettingsSection>

        <SettingsSection title="Message" description="Tap a tag to drop it into the message. Each one is swapped for the real detail when the reminder is sent.">
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-3">
              <FormField label="Message template" htmlFor="credit-template" hint={`${draft.messageTemplate.length}/320`}>
                <Textarea ref={area} id="credit-template" value={draft.messageTemplate} onChange={(e) => patch({ messageTemplate: e.target.value })} placeholder={DEFAULT_TEMPLATE} rows={5} />
              </FormField>
              <div className="flex flex-wrap gap-2">
                {TOKENS.map((t) => <button key={t.token} type="button" onClick={() => insert(t.token)} className="rounded-md border border-card-border px-2.5 py-1 text-[13px] font-medium hover:border-primary/40 hover:bg-primary-soft">+ {t.label}</button>)}
                <button type="button" onClick={() => patch({ messageTemplate: DEFAULT_TEMPLATE })} className="px-1 text-[13px] font-medium text-primary hover:underline">Use the standard message</button>
              </div>
            </div>
            <div>
              <span className="mb-2 flex items-center gap-2 text-sm font-semibold"><MessageSquareText className="size-4 text-primary" /> Preview</span>
              <div className="rounded-xl bg-muted/60 p-4">
                <p className="max-w-[340px] whitespace-pre-line rounded-2xl rounded-tl-sm border border-card-border bg-card px-4 py-3 text-sm leading-6" aria-live="polite">{preview || 'Your message shows here.'}</p>
                <p className="mt-2 text-xs text-muted-foreground">Sent by {CHANNELS[draft.channel]} to an example customer.</p>
              </div>
            </div>
          </div>
        </SettingsSection>

        <SaveBar dirty={dirty} saving={save.isPending} problem={dirty ? problem : null} onReset={reset} onSave={() => !problem && save.mutate(draft)} />
      </div>
    </SettingsShell>
  )
}
