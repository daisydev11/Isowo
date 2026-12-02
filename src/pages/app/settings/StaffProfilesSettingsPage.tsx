import { ClipboardList } from 'lucide-react'
import { EmptyState } from '@/components/shared'
import { SaveFooter, SettingsSection, SettingsShell } from '@/components/settings/SettingsShell'
import { useDraft } from '@/components/settings/useDraft'
import { Badge } from '@/components/ui/badge'
import { SegmentedControl } from '@/components/ui/segmented'
import { Switch } from '@/components/ui/switch'
import { useSettings } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { updateSettings } from '@/services'
import type { Settings } from '@/types'
import { plural } from '@/utils/format'

type Field = Settings['staffProfileFields'][number]

/** Fields offered on top of whatever an older settings record already holds. */
const EXTRA_FIELDS: Field[] = [
  { key: 'photo', label: 'Profile photo', required: false, enabled: false },
  { key: 'dateOfBirth', label: 'Date of birth', required: false, enabled: false },
  { key: 'emergencyContact', label: 'Emergency contact', required: false, enabled: false },
  { key: 'guarantor', label: 'Guarantor', required: false, enabled: false },
]

const HINTS: Record<string, string> = {
  phone: 'So you can reach them outside work.',
  address: 'Where they live.',
  nextOfKin: 'Name and phone number of a close relative.',
  bank: 'Bank, account name and account number for salary.',
  idDocument: 'A photo of an NIN slip, voter’s card, licence or passport.',
  photo: 'A clear picture of their face for their profile.',
  dateOfBirth: 'Used for age checks and birthday notes.',
  emergencyContact: 'Who to call if something happens at work.',
  guarantor: 'Someone who vouches for them, with a phone number.',
}

function withExtras(saved: Field[]): Field[] {
  return [...saved, ...EXTRA_FIELDS.filter((extra) => !saved.some((f) => f.key === extra.key))]
}

/** Settings → Staff profiles: what a new staff member is asked for when they join. */
export default function StaffProfilesSettingsPage() {
  const settings = useSettings()
  const { draft, set, dirty, reset } = useDraft<Field[]>(withExtras(settings.data?.staffProfileFields ?? []))
  const save = useAppMutation((fields: Field[]) => updateSettings({ staffProfileFields: fields }, 'Updated staff profile fields'), {
    success: (_data, fields) => {
      const on = fields.filter((f) => f.enabled)
      return { title: 'Staff profile fields saved', detail: `New staff fill in ${plural(on.length, 'field')}, ${on.filter((f) => f.required).length} of them required.` }
    },
    errorTitle: 'Staff profile fields not saved',
  })
  const change = (key: string, part: Partial<Field>) => set(draft.map((f) => (f.key === key ? { ...f, ...part } : f)))
  const enabled = draft.filter((f) => f.enabled)

  return (
    <SettingsShell title="Staff profiles" subtitle="Choose what new staff fill in when they accept your invite." loading={settings.isLoading} error={settings.error} onRetry={() => void settings.refetch()}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <SettingsSection
          title="Fields to collect"
          description="Name and email are always asked. Turn a field on to add it, then mark it required or optional."
          footer={<SaveFooter dirty={dirty} saving={save.isPending} onSave={() => save.mutate(draft)} onReset={reset} />}
        >
          <ul className="divide-y divide-border">
            {draft.map((field) => (
              <li key={field.key} className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <Switch id={`field-${field.key}`} checked={field.enabled} onCheckedChange={(on) => change(field.key, { enabled: on, required: on ? field.required : false })} className="mt-0.5" />
                  <div className="min-w-0">
                    <label htmlFor={`field-${field.key}`} className="block text-sm font-semibold">{field.label}</label>
                    <p className="text-[13px] leading-5 text-muted-foreground">{HINTS[field.key] ?? 'Shown on the join form.'}</p>
                  </div>
                </div>
                {field.enabled && (
                  <SegmentedControl
                    aria-label={`${field.label}: required or optional`}
                    value={field.required ? 'required' : 'optional'}
                    onValueChange={(value) => change(field.key, { required: value === 'required' })}
                    options={[{ value: 'optional', label: 'Optional' }, { value: 'required', label: 'Required' }]}
                    className="self-start sm:self-center"
                  />
                )}
              </li>
            ))}
          </ul>
        </SettingsSection>

        <SettingsSection title="What new staff see" description="A preview of the join form with your current choices.">
          <ol className="space-y-2.5">
            {['Full name', 'Email address'].map((label) => (
              <li key={label} className="flex items-center justify-between gap-2 rounded-lg border border-card-border px-3 py-2.5 text-sm"><span>{label}</span><Badge variant="neutral">Always</Badge></li>
            ))}
            {enabled.map((field) => (
              <li key={field.key} className="flex items-center justify-between gap-2 rounded-lg border border-card-border px-3 py-2.5 text-sm">
                <span>{field.label}</span>
                <Badge variant={field.required ? 'primary' : 'outline'}>{field.required ? 'Required' : 'Optional'}</Badge>
              </li>
            ))}
          </ol>
          {enabled.length === 0 && <EmptyState size="compact" icon={ClipboardList} title="Only the basics" description="Turn a field on to collect more than a name and an email." />}
        </SettingsSection>
      </div>
    </SettingsShell>
  )
}
