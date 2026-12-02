import { Settings, ShieldCheck } from 'lucide-react'
import { PageHeader, SettingsCardLink } from '@/components/shared'
import { paths } from '@/navigation/paths'

/** Landing page for the sidebar's Settings group: two large cards. */
export default function SettingsSectionPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" subtitle="All the pages in the Settings group." />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <SettingsCardLink chevron title="Settings" description="Business, store, billing and account options." to={paths.settings} icon={Settings} />
        <SettingsCardLink chevron title="Activity Log" description="A record of each change made in your business." to={paths.activityLog} icon={ShieldCheck} />
      </div>
    </div>
  )
}
