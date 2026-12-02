import { Link } from 'react-router-dom'
import { FormField } from '@/components/shared'
import { SaveBar } from '@/components/settings/SaveBar'
import { SettingsSection, SettingsShell, ToggleRow } from '@/components/settings/SettingsShell'
import { toNumber, useDraft } from '@/components/settings/useDraft'
import { Input } from '@/components/ui/input'
import { useStoreSettings } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useSession } from '@/hooks/useAuth'
import { paths } from '@/navigation/paths'
import { updateStoreSettings } from '@/services'
import { cn } from '@/utils/cn'

interface Values {
  enabled: boolean
  openingTime: string
  closingTime: string
  lateAfterMinutes: number
  workDays: number[]
  requireLocation: boolean
}

const DAYS = [{ value: 1, label: 'Mon' }, { value: 2, label: 'Tue' }, { value: 3, label: 'Wed' }, { value: 4, label: 'Thu' }, { value: 5, label: 'Fri' }, { value: 6, label: 'Sat' }, { value: 0, label: 'Sun' }]

function clock(time: string): string {
  const [h, m] = time.split(':').map(Number)
  if (!Number.isFinite(h) || !Number.isFinite(m)) return time
  return `${h % 12 || 12}:${String(m).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`
}

function addMinutes(time: string, minutes: number): string {
  const [h, m] = time.split(':').map(Number)
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** Settings → Attendance: whether this store tracks clock-ins, and the rules it uses. */
export default function AttendanceSettingsPage() {
  const { store } = useSession()
  const settings = useStoreSettings()
  const a = settings.data?.attendance
  const { draft, patch, dirty, reset } = useDraft<Values>({
    enabled: a?.enabled ?? false, openingTime: a?.openingTime ?? '08:00', closingTime: a?.closingTime ?? '17:00',
    lateAfterMinutes: a?.lateAfterMinutes ?? 15, workDays: a?.workDays ?? [1, 2, 3, 4, 5, 6], requireLocation: a?.requireLocation ?? false,
  })
  const save = useAppMutation((values: Values) => updateStoreSettings({ attendance: values }, `${values.enabled ? 'Turned on' : 'Updated'} attendance for ${store.name}`), {
    success: (_data, values) => (values.enabled
      ? { title: 'Attendance settings saved', detail: `Staff in ${store.name} clock in from My Attendance. Late after ${clock(addMinutes(values.openingTime, values.lateAfterMinutes))}.` }
      : { title: 'Attendance settings saved', detail: `${store.name} does not track attendance.` }),
    errorTitle: 'Attendance settings not saved',
  })
  const toggleDay = (day: number) => patch({ workDays: draft.workDays.includes(day) ? draft.workDays.filter((d) => d !== day) : [...draft.workDays, day].sort() })
  const problem =
    !draft.openingTime || !draft.closingTime ? 'Enter a start and an end time.'
    : draft.closingTime <= draft.openingTime ? 'Work must end after it starts.'
    : draft.lateAfterMinutes < 0 || draft.lateAfterMinutes > 180 ? 'Grace time must be between 0 and 180 minutes.'
    : draft.enabled && draft.workDays.length === 0 ? 'Choose at least one work day.'
    : null
  const off = !draft.enabled

  return (
    <SettingsShell title="Attendance" subtitle="Clock-in, work hours and lateness rules for this store." storeOnly loading={settings.isLoading} error={settings.error} onRetry={() => void settings.refetch()}>
      <div className="space-y-4">
        <SettingsSection title="Attendance tracking" description="When this is on, each staff member clocks in and out from their own My Attendance page.">
          <ToggleRow id="attendance-enabled" label="Track attendance in this store" description={<>Turn it off and <Link to={paths.myAttendance} className="font-medium text-primary hover:underline">My Attendance</Link> tells staff the store does not track it. Past records are kept.</>} checked={draft.enabled} onCheckedChange={(enabled) => patch({ enabled })} className="rounded-xl bg-muted/50 p-4" />
        </SettingsSection>

        <SettingsSection title="Work hours" description="Used to tell who is on time, who is late and how long a full day is.">
          <fieldset disabled={off} className={cn('space-y-5', off && 'opacity-60')}>
            <div className="grid gap-5 sm:grid-cols-3">
              <FormField label="Work starts" htmlFor="attendance-start">
                <Input id="attendance-start" type="time" value={draft.openingTime} onChange={(e) => patch({ openingTime: e.target.value })} />
              </FormField>
              <FormField label="Work ends" htmlFor="attendance-end">
                <Input id="attendance-end" type="time" value={draft.closingTime} onChange={(e) => patch({ closingTime: e.target.value })} />
              </FormField>
              <FormField label="Grace time (minutes)" htmlFor="attendance-grace" hint={draft.openingTime ? `A clock-in after ${clock(addMinutes(draft.openingTime, draft.lateAfterMinutes))} counts as late.` : undefined}>
                <Input id="attendance-grace" type="number" min={0} max={180} inputMode="numeric" value={draft.lateAfterMinutes} onChange={(e) => patch({ lateAfterMinutes: Math.round(toNumber(e.target.value)) })} placeholder="e.g. 15" />
              </FormField>
            </div>
            <div>
              <span className="mb-2 block text-sm font-semibold">Work days</span>
              <div role="group" aria-label="Work days" className="flex flex-wrap gap-2">
                {DAYS.map((day) => {
                  const on = draft.workDays.includes(day.value)
                  return (
                    <button key={day.value} type="button" aria-pressed={on} onClick={() => toggleDay(day.value)} className={cn('h-10 min-w-[52px] rounded-lg border px-3 text-sm font-semibold transition-colors duration-150', on ? 'border-primary bg-primary text-primary-foreground' : 'border-card-border text-muted-foreground hover:bg-muted/60')}>
                      {day.label}
                    </button>
                  )
                })}
              </div>
              <p className="mt-2 text-[13px] text-muted-foreground">Nobody is marked absent on a day that is not a work day.</p>
            </div>
          </fieldset>
        </SettingsSection>

        <SettingsSection title="Location" description="Stop clock-ins from home.">
          <ToggleRow id="attendance-location" label="Staff must be at the store to clock in" description="Their phone asks for its location when they clock in. A clock-in away from the store is refused." checked={draft.requireLocation} disabled={off} onCheckedChange={(requireLocation) => patch({ requireLocation })} />
        </SettingsSection>

        <SaveBar dirty={dirty} saving={save.isPending} problem={dirty ? problem : null} onReset={reset} onSave={() => !problem && save.mutate(draft)} />
      </div>
    </SettingsShell>
  )
}
