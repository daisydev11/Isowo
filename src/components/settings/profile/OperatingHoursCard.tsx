import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { useAppMutation } from '@/hooks/useAppMutation'
import { updateBusiness } from '@/services'
import type { Business, OperatingHours, WeekdayKey } from '@/types'
import { SaveFooter, SettingsSection } from '../SettingsShell'
import { useDraft } from '../useDraft'

export const WEEKDAYS: { key: WeekdayKey; label: string }[] = [
  { key: 'mon', label: 'Monday' }, { key: 'tue', label: 'Tuesday' }, { key: 'wed', label: 'Wednesday' }, { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' }, { key: 'sat', label: 'Saturday' }, { key: 'sun', label: 'Sunday' },
]

export function defaultOperatingHours(): OperatingHours {
  const day = (open: boolean) => ({ open, from: '08:00', to: '18:00' })
  return { mon: day(true), tue: day(true), wed: day(true), thu: day(true), fri: day(true), sat: day(true), sun: day(false) }
}

/** Opening and closing time for each day of the week. */
export function OperatingHoursCard({ business }: { business: Business }) {
  const { draft, set, dirty, reset } = useDraft<OperatingHours>(business.operatingHours ?? defaultOperatingHours())
  const invalid = WEEKDAYS.filter(({ key }) => draft[key].open && draft[key].from >= draft[key].to)
  const save = useAppMutation(updateBusiness, {
    refreshSession: true,
    success: () => ({ title: 'Operating hours saved', detail: `Open ${WEEKDAYS.filter(({ key }) => draft[key].open).length} days a week.` }),
    errorTitle: 'Operating hours not saved',
  })
  const change = (key: WeekdayKey, part: Partial<OperatingHours[WeekdayKey]>) => set({ ...draft, [key]: { ...draft[key], ...part } })

  return (
    <SettingsSection
      title="Operating hours"
      description="The days and times you are open. Customers see these on your shop listing."
      footer={<SaveFooter dirty={dirty || !business.operatingHours} saving={save.isPending} onSave={() => invalid.length === 0 && save.mutate({ operatingHours: draft })} onReset={reset} label="Save hours" />}
    >
      <ul className="divide-y divide-border">
        {WEEKDAYS.map(({ key, label }) => {
          const day = draft[key]
          const bad = day.open && day.from >= day.to
          return (
            <li key={key} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
              <div className="flex w-36 items-center gap-3">
                <Switch id={`hours-${key}`} checked={day.open} onCheckedChange={(open) => change(key, { open })} aria-label={`Open on ${label}`} />
                <label htmlFor={`hours-${key}`} className="text-sm font-semibold">{label}</label>
              </div>
              {day.open ? (
                <div className="flex items-center gap-2">
                  <Input type="time" aria-label={`${label} opening time`} value={day.from} onChange={(e) => change(key, { from: e.target.value })} invalid={bad} className="h-10 w-[124px]" />
                  <span className="text-sm text-muted-foreground">to</span>
                  <Input type="time" aria-label={`${label} closing time`} value={day.to} onChange={(e) => change(key, { to: e.target.value })} invalid={bad} className="h-10 w-[124px]" />
                </div>
              ) : (
                <span className="text-sm text-muted-foreground">Closed</span>
              )}
              {bad && <p role="alert" className="w-full text-[13px] font-medium text-destructive dark:text-red-300">Closing time must be after opening time.</p>}
            </li>
          )
        })}
      </ul>
    </SettingsSection>
  )
}
