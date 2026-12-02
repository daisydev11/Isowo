import { Link } from 'react-router-dom'
import { useSession } from '@/hooks/useAuth'
import { paths } from '@/navigation/paths'

const PLAN_NAMES = { free: 'Free', solo: 'Solo', staff: 'With Staff', multi: 'Multi-Store' } as const

/** Soft purple pill under the top bar on every page, linking to Billing. */
export function TrialPill() {
  const { business } = useSession()
  const daysLeft = Math.ceil((new Date(business.trialEndsAt).getTime() - Date.now()) / 86_400_000)
  const text = daysLeft > 0 ? `${daysLeft} day${daysLeft === 1 ? '' : 's'} left in your trial` : 'Your trial has ended'
  return (
    <Link
      to={paths.settingsPage.billing}
      className="inline-flex max-w-full items-center rounded-full bg-primary-soft px-3 py-1 text-[13px] font-medium text-primary transition-colors hover:bg-primary/15"
    >
      <span className="truncate">{text} · Subscribe to {PLAN_NAMES[business.plan]}</span>
    </Link>
  )
}
