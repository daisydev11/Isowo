import { SettingsShell } from '@/components/settings/SettingsShell'
import { AccountPreferencesCard } from '@/components/settings/profile/AccountPreferencesCard'
import { BusinessDetailsCard } from '@/components/settings/profile/BusinessDetailsCard'
import { ChangePasswordCard } from '@/components/settings/profile/ChangePasswordCard'
import { OperatingHoursCard } from '@/components/settings/profile/OperatingHoursCard'
import { useBusiness } from '@/hooks/queries'

/** Settings → Business profile, plus the signed-in user's own account basics. */
export default function BusinessProfileSettingsPage() {
  const business = useBusiness()
  return (
    <SettingsShell title="Business profile" subtitle="Your name, logo, opening hours and how customers reach you." loading={business.isLoading} error={business.error} onRetry={() => void business.refetch()}>
      {business.data && (
        <div className="space-y-4">
          <BusinessDetailsCard business={business.data} />
          <OperatingHoursCard business={business.data} />
          <div className="pt-2">
            <h2 className="text-[17px] font-semibold">Account and security</h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">These belong to your own login and follow you across every business you can open.</p>
          </div>
          <ChangePasswordCard />
          <AccountPreferencesCard />
        </div>
      )}
    </SettingsShell>
  )
}
