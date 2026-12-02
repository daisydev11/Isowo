import { ArrowRight, Check, ChevronDown, Gift, Sparkles, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useChecklist } from '@/hooks/queries'
import { useStoredState } from '@/hooks/useStoredState'
import { paths } from '@/navigation/paths'
import { cn } from '@/utils/cn'

/** Soft purple checklist card. Steps tick themselves off from real data; the card hides once all are done. */
export function GetStartedCard() {
  const { data, isLoading } = useChecklist()
  const [open, setOpen] = useStoredState<boolean>('isowo.getStarted.open', true)
  if (isLoading) return <Skeleton className="h-44 w-full rounded-2xl" />
  if (!data || !data.current) return null
  const step = data.current
  const number = data.steps.findIndex((s) => s.id === step.id) + 1
  const remaining = data.total - data.done - 1

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-2xl border border-primary/25 bg-primary-soft p-4">
      <CollapsibleTrigger className="flex w-full items-start justify-between gap-3 text-left">
        <span>
          <span className="block text-[15px] font-semibold">Get started</span>
          <span className="block text-[13px] text-muted-foreground">{data.done} of {data.total} done · steps tick off by themselves as you go</span>
        </span>
        <ChevronDown className={cn('mt-1 size-[18px] shrink-0 transition-transform duration-200', !open && '-rotate-90')} />
      </CollapsibleTrigger>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-primary/15" role="progressbar" aria-valuemin={0} aria-valuemax={data.total} aria-valuenow={data.done} aria-label="Set-up progress">
        <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${(data.done / data.total) * 100}%` }} />
      </div>
      <CollapsibleContent>
        <div className="mt-3 flex gap-3 rounded-xl border border-card-border bg-card p-3.5">
          <span className="tabular flex size-6 shrink-0 items-center justify-center rounded-full border-[1.5px] border-primary text-xs font-bold text-primary">{number}</span>
          <div className="min-w-0">
            <p className="text-[15px] font-medium leading-6">{step.title}</p>
            <p className="text-[13px] text-muted-foreground">{step.description}</p>
            {step.unlocksHint && (
              <p className="mt-1 flex items-center gap-1.5 text-[13px] font-medium text-primary"><Sparkles className="size-3.5 shrink-0" /> {step.unlocksHint}</p>
            )}
            <Button asChild size="sm" className="mt-3"><Link to={step.href}>Start <ArrowRight /></Link></Button>
          </div>
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-medium text-primary">
          {remaining > 0 ? `${remaining} more after this` : 'Last step'}
          {data.steps.filter((s) => s.done).map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1 font-normal text-muted-foreground"><Check className="size-3.5 text-success" /> {s.title}</span>
          ))}
        </p>
      </CollapsibleContent>
    </Collapsible>
  )
}

/** Dismissible referral banner with a gift icon. */
export function ReferralBanner() {
  const [dismissed, setDismissed] = useStoredState<boolean>('isowo.referralBanner.dismissed', false)
  if (dismissed) return null
  return (
    <div className="flex items-center gap-3.5 rounded-2xl border border-primary/25 bg-primary-soft p-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-background text-primary"><Gift className="size-5" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold leading-5">Know another owner who needs this? Refer them and earn.</p>
        {/* TODO(owner): confirm the referral reward amount. */}
        <Link to={paths.settingsPage.billing} className="mt-0.5 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-primary">
          Reward to be confirmed <ArrowRight className="size-3.5" />
        </Link>
      </div>
      <button type="button" onClick={() => setDismissed(true)} aria-label="Dismiss referral banner" className="flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-primary/10">
        <X className="size-[18px]" />
      </button>
    </div>
  )
}
