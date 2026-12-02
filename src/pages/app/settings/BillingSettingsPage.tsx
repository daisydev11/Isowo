import { Check, CreditCard, FileText, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDialog, EmptyState } from '@/components/shared'
import { SettingsSection, SettingsShell } from '@/components/settings/SettingsShell'
import { BILLING_PLANS, planName, PRICE_TO_CONFIRM, type BillingPlan } from '@/components/settings/billingPlans'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useBusiness } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { updateBusiness } from '@/services'
import { GRACE_DAYS, TRIAL_DAYS } from '@/services/defaults'
import { cn } from '@/utils/cn'
import { addDays } from '@/utils/date'
import { formatDate, plural } from '@/utils/format'

const DAY = 86_400_000

/** Settings → Billing: trial, plan and payment details. No money moves on this page. */
export default function BillingSettingsPage() {
  const business = useBusiness()
  const [choosing, setChoosing] = useState<BillingPlan | null>(null)
  const change = useAppMutation(updateBusiness, {
    refreshSession: true,
    success: (b) => ({ title: `You are on ${planName(b.plan)}`, detail: 'Your plan choice is saved. No payment has been taken.' }),
    errorTitle: 'Plan not changed',
    onSuccess: () => setChoosing(null),
  })

  const b = business.data
  const trialEnd = b ? new Date(b.trialEndsAt) : new Date()
  const daysLeft = Math.ceil((trialEnd.getTime() - Date.now()) / DAY)
  const graceEnd = addDays(trialEnd, GRACE_DAYS)
  const graceLeft = Math.ceil((graceEnd.getTime() - Date.now()) / DAY)
  const stage: 'trial' | 'grace' | 'ended' = daysLeft > 0 ? 'trial' : graceLeft > 0 ? 'grace' : 'ended'
  const used = Math.min(100, Math.max(0, ((TRIAL_DAYS - daysLeft) / TRIAL_DAYS) * 100))

  return (
    <SettingsShell title="Billing" subtitle="Your trial, your plan and how you pay." loading={business.isLoading} error={business.error} onRetry={() => void business.refetch()}>
      {b && (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-primary/20 bg-primary-soft p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-primary"><Sparkles className="size-4" /> {stage === 'trial' ? 'Free trial' : stage === 'grace' ? 'Grace week' : 'Trial ended'}</div>
              <p className="mt-2 text-[28px] font-semibold leading-9">
                {stage === 'trial' ? `${plural(daysLeft, 'day')} left` : stage === 'grace' ? `${plural(graceLeft, 'day')} of grace left` : 'You are on the free plan'}
              </p>
              <p className="mt-1 text-[13px] leading-5 text-muted-foreground">
                {stage === 'trial' && `Every tool is open until ${formatDate(trialEnd)}. After that you get ${GRACE_DAYS} more days to decide.`}
                {stage === 'grace' && `Your trial ended on ${formatDate(trialEnd)}. Paid tools stay open until ${formatDate(graceEnd)}.`}
                {stage === 'ended' && 'Paid tools are view-only. Nothing has been deleted, and it all switches back on when you subscribe.'}
              </p>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-background" role="progressbar" aria-label="Trial used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(used)}>
                <div className="h-full rounded-full bg-primary" style={{ width: `${used}%` }} />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{/* TODO(owner): decide what happens when the trial ends. The grace week is a placeholder. */}{TRIAL_DAYS}-day trial, then a {GRACE_DAYS}-day grace week. The grace week is to be confirmed.</p>
            </div>
            <SettingsSection title="Current plan" description="The plan your business moves to when the trial ends.">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[22px] font-semibold leading-7">{planName(b.plan)}</p>
                  <p className="text-sm text-muted-foreground">{BILLING_PLANS.find((p) => p.id === b.plan)?.price}</p>
                </div>
                <Badge variant={stage === 'ended' ? 'neutral' : 'success'} shape="pill">{stage === 'trial' ? 'On trial' : stage === 'grace' ? 'In grace week' : 'Free plan active'}</Badge>
              </div>
              <p className="text-[13px] leading-5 text-muted-foreground">If you never subscribe, your account stays open on the free plan and your records stay where they are.</p>
            </SettingsSection>
          </div>

          <SettingsSection title="Plans" description="Pick the plan that fits. You can move up or down at any time.">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {BILLING_PLANS.map((plan) => {
                const current = plan.id === b.plan
                return (
                  <div key={plan.id} className={cn('flex flex-col rounded-xl border p-4', current ? 'border-primary bg-primary-soft/50' : 'border-card-border')}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-semibold">{plan.name}</h3>
                      {current && <Badge variant="primary">Your plan</Badge>}
                    </div>
                    <p className="mt-0.5 text-[13px] text-muted-foreground">{plan.audience}</p>
                    <p className={cn('mt-3 font-semibold', plan.price === PRICE_TO_CONFIRM ? 'text-[15px]' : 'text-2xl')}>{plan.price}</p>
                    <ul className="mt-3 flex-1 space-y-1.5 text-[13px] leading-5">
                      {plan.features.map((feature) => <li key={feature} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" /> {feature}</li>)}
                    </ul>
                    <Button variant={current ? 'secondary' : 'outline'} className="mt-4 w-full" disabled={current} onClick={() => setChoosing(plan)}>{current ? 'Current plan' : `Choose ${plan.name}`}</Button>
                  </div>
                )
              })}
            </div>
          </SettingsSection>

          <div className="grid gap-4 lg:grid-cols-2">
            <SettingsSection title="Payment details" description="The card or account your subscription is charged to.">
              {/* TODO(owner): connect the payment provider once it is chosen. No real payment is taken here. */}
              <EmptyState size="compact" icon={CreditCard} title="No payment method yet" description="Paying online is not switched on yet. You will be able to add a card or pay by transfer here before your trial ends." action={<Button variant="outline" disabled>Add payment method</Button>} />
            </SettingsSection>
            <SettingsSection title="Invoices" description="A receipt for every payment you make to Isowo.">
              <EmptyState size="compact" icon={FileText} title="No invoices yet" description="Your first invoice appears here after your first payment. You can download each one as a PDF." />
            </SettingsSection>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(choosing)}
        onOpenChange={(open) => !open && setChoosing(null)}
        title={`Move to ${choosing?.name ?? ''}?`}
        description={`Your business will be on the ${choosing?.name ?? ''} plan (${choosing?.price ?? ''}) once the trial ends. No payment is taken now, and you can change your mind at any time.`}
        confirmLabel={`Choose ${choosing?.name ?? ''}`}
        loading={change.isPending}
        onConfirm={() => choosing && change.mutate({ plan: choosing.id })}
      />
    </SettingsShell>
  )
}
