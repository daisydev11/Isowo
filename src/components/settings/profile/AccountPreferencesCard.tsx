import { LogOut, Monitor, Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { SegmentedControl } from '@/components/ui/segmented'
import { useNotificationPreferences } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useAuth, useSession } from '@/hooks/useAuth'
import { useTheme, type ThemePreference } from '@/hooks/useTheme'
import { paths } from '@/navigation/paths'
import { updateNotificationPreferences } from '@/services'
import { DEFAULT_NOTIFICATION_PREFERENCES, type NotificationPreferences } from '@/types'
import { notify } from '@/utils/toast'
import { SettingsSection, ToggleRow } from '../SettingsShell'

const NOTIFICATIONS = [
  { key: 'lowStock', label: 'Low stock alerts', description: 'When an item drops to its reorder level.' },
  { key: 'dailySummary', label: 'Daily sales summary', description: 'One message after closing with the day’s totals.' },
  { key: 'creditDue', label: 'Credit due', description: 'When a customer’s balance reaches its due date.' },
  { key: 'staffActivity', label: 'Staff activity', description: 'Clock-ins, voids and refunds made by your team.' },
  { key: 'productNews', label: 'Product news', description: 'New tools and tips from Isowo, at most twice a month.' },
] as const

type NotificationKey = keyof NotificationPreferences

const THEMES: { value: ThemePreference; label: React.ReactNode }[] = [
  { value: 'system', label: <span className="inline-flex items-center gap-1.5"><Monitor className="size-4" /> System</span> },
  { value: 'light', label: <span className="inline-flex items-center gap-1.5"><Sun className="size-4" /> Light</span> },
  { value: 'dark', label: <span className="inline-flex items-center gap-1.5"><Moon className="size-4" /> Dark</span> },
]

/** Personal options for the signed-in user: notifications, appearance and logging out. */
export function AccountPreferencesCard() {
  const { user } = useSession()
  const { logout } = useAuth()
  const navigate = useNavigate()
  const { preference, setPreference } = useTheme()
  // Saved through the service layer: on this device in the demo, on the person's own record when online.
  // "Low stock alerts" also decides whether the owner gets the low-stock email.
  const prefs = { ...DEFAULT_NOTIFICATION_PREFERENCES, ...useNotificationPreferences().data }
  const save = useAppMutation((input: { key: NotificationKey; label: string; on: boolean }) => updateNotificationPreferences({ [input.key]: input.on }), {
    success: (_saved, input) => ({ title: 'Notification preference saved', detail: `${input.label} ${input.on ? 'turned on' : 'turned off'}.` }),
    errorTitle: 'Preference not saved',
  })
  const [leaving, setLeaving] = useState(false)

  const toggle = (key: NotificationKey, label: string, on: boolean) => save.mutate({ key, label, on })
  const onLogout = async () => {
    setLeaving(true)
    await logout()
    navigate(paths.login)
  }

  return (
    <>
      <SettingsSection title="Notifications" description={`What Isowo tells you about, ${user.fullName.split(' ')[0]}. These are your own choices; your staff set theirs.`}>
        <div className="divide-y divide-border">
          {NOTIFICATIONS.map((item) => (
            <ToggleRow key={item.key} id={`notify-${item.key}`} label={item.label} description={item.description} checked={save.isPending && save.variables?.key === item.key ? save.variables.on : prefs[item.key]} onCheckedChange={(on) => toggle(item.key, item.label, on)} className="py-3.5 first:pt-0 last:pb-0" />
          ))}
        </div>
      </SettingsSection>
      <div className="grid gap-4 lg:grid-cols-2">
        <SettingsSection title="Appearance" description="System follows the light or dark setting of your phone or computer.">
          <SegmentedControl
            aria-label="Appearance"
            value={preference}
            options={THEMES}
            onValueChange={(next) => { setPreference(next); notify.success('Appearance changed', next === 'system' ? 'Isowo now follows your device.' : `Isowo is now in ${next} mode.`) }}
          />
        </SettingsSection>
        <SettingsSection title="Log out" description={`You are signed in as ${user.email}. Your records stay safe when you leave.`}>
          <Button variant="outline" loading={leaving} onClick={onLogout}><LogOut /> Log out</Button>
        </SettingsSection>
      </div>
    </>
  )
}
