import { ShieldCheck, ShoppingCart, Trophy, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ErrorState } from '@/components/shared/EmptyState'
import { CardSkeleton } from '@/components/shared/Skeletons'
import { Card } from '@/components/ui/card'
import { useSession } from '@/hooks/useAuth'
import { usePersonalSummary } from '@/hooks/queries'
import { paths } from '@/navigation/paths'
import { formatDate, formatLongDate, greeting } from '@/utils/format'

export function PersonalTab() {
  const { user } = useSession()
  const { data, isLoading, error, refetch } = usePersonalSummary()
  return (
    <div className="space-y-6">
      <header>
        <p className="text-[15px] text-muted-foreground">{formatLongDate(new Date())}</p>
        <h1 className="mt-0.5 text-[26px] font-bold leading-8 tracking-[-0.5px]">{greeting()}, {user.fullName}</h1>
      </header>
      <Link to={paths.newSale} className="ripple-host flex min-h-[76px] items-center justify-between gap-4 rounded-xl bg-primary px-5 py-4 text-white transition-colors hover:bg-primary/90">
        <ShoppingCart className="size-5" />
        <span className="text-right">
          <span className="block text-[15px] font-semibold">New sale</span>
          <span className="block text-[13px] text-white/80">Ring up a customer</span>
        </span>
      </Link>
      {error ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : isLoading || !data ? (
        <div className="max-w-[560px] space-y-6"><CardSkeleton /><CardSkeleton /></div>
      ) : (
        <div className="max-w-[560px] space-y-6">
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-base font-semibold"><Wallet className="size-[18px]" /> Pay</h2>
              <Link to={paths.myPayroll} className="text-[15px] font-semibold text-primary hover:underline">Payment history</Link>
            </div>
            <p className="mt-3 text-[15px] text-muted-foreground">{data.openPeriodLabel ? `Open period: ${data.openPeriodLabel}` : 'No open period'}</p>
            <p className="mt-3 flex items-center justify-between text-[15px]"><span className="text-muted-foreground">Last paid</span><span className="tabular font-semibold">{data.lastPaidAt ? formatDate(data.lastPaidAt) : '—'}</span></p>
          </Card>
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-base font-semibold"><Trophy className="size-[18px] text-warning" /> Achievements</h2>
              <Link to={paths.tool('leaderboard')} className="text-[15px] font-semibold text-primary hover:underline">Leaderboard</Link>
            </div>
            <p className="mt-3 flex items-center justify-between text-[15px]"><span className="text-muted-foreground">Points</span><span className="tabular font-bold">{data.points}</span></p>
            <p className="mt-3 text-[13px] text-muted-foreground">{data.badges.length > 0 ? `Badges earned: ${data.badges.join(', ')}` : 'No badges so far. Keep selling and arrive on time to earn your first.'}</p>
          </Card>
          <Card className="flex items-center gap-3.5 p-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-success/15 text-success"><ShieldCheck className="size-5" /></span>
            <div>
              <h2 className="text-base font-semibold">Verified account</h2>
              <p className="text-[13px] text-muted-foreground">{user.email}</p>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
