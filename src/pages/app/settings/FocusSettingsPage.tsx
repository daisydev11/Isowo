import { ArrowRight, BookOpen, CalendarClock, Check, LockKeyhole, Package, ShoppingCart, Store, TrendingUp, UsersRound, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { SaveFooter, SettingsSection, SettingsShell, ToggleRow } from '@/components/settings/SettingsShell'
import { useDraft } from '@/components/settings/useDraft'
import { Badge } from '@/components/ui/badge'
import { useBusiness, useUnlockState } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { TOOL_ICONS } from '@/navigation/nav'
import { updateBusiness } from '@/services'
import { cn } from '@/utils/cn'
import { plural } from '@/utils/format'

const FOCUS_OPTIONS: { id: string; title: string; text: string; icon: LucideIcon }[] = [
  { id: 'selling', title: 'Selling and receipts', text: 'Ring up sales fast and hand every customer a receipt.', icon: ShoppingCart },
  { id: 'stock', title: 'Keeping track of stock', text: 'Know what is on the shelf and what is running low.', icon: Package },
  { id: 'credit', title: 'Customers and credit', text: 'Remember who buys from you and who still owes.', icon: BookOpen },
  { id: 'staff', title: 'Managing staff', text: 'Logins, attendance and pay for each person on the team.', icon: UsersRound },
  { id: 'bookings', title: 'Bookings and services', text: 'Appointments and services rather than goods on a shelf.', icon: CalendarClock },
  { id: 'money', title: 'Expenses and profit', text: 'See what comes in, what goes out and what is left.', icon: TrendingUp },
  { id: 'branches', title: 'Running several stores', text: 'One view across every branch you own.', icon: Store },
]

/** Settings → Your focus: what the owner uses Isowo for, and which tools the menu shows. */
export default function FocusSettingsPage() {
  const business = useBusiness()
  const unlocks = useUnlockState()
  const { draft, set, dirty, reset } = useDraft<string[]>(business.data?.focus ?? [])
  const saveFocus = useAppMutation(updateBusiness, {
    refreshSession: true,
    success: (b) => ({ title: 'Your focus is saved', detail: b.focus.length ? `${plural(b.focus.length, 'area')} chosen. We will point you to the tools that fit.` : 'No area chosen. You can pick some at any time.' }),
    errorTitle: 'Focus not saved',
  })
  const saveTools = useAppMutation(updateBusiness, {
    refreshSession: true,
    success: (b) => (b.showAllTools ? { title: 'Every tool is in your menu', detail: 'All twelve extra tools now show in the sidebar.' } : { title: 'Menu back to step-by-step', detail: 'Tools join the sidebar as you start using each part.' }),
    errorTitle: 'Menu not changed',
  })
  const toggle = (id: string) => set(draft.includes(id) ? draft.filter((x) => x !== id) : [...draft, id])
  const showAll = Boolean(business.data?.showAllTools)

  return (
    <SettingsShell
      title="Your focus"
      subtitle="Tell us what you use Isowo for, and choose how much the menu shows."
      loading={business.isLoading || unlocks.isLoading}
      error={business.error ?? unlocks.error}
      onRetry={() => { void business.refetch(); void unlocks.refetch() }}
    >
      <div className="space-y-4">
        <SettingsSection
          title="What do you use Isowo for?"
          description="Pick as many as fit. This shapes the tips and shortcuts you see; it never hides your records."
          footer={<SaveFooter dirty={dirty} saving={saveFocus.isPending} onSave={() => saveFocus.mutate({ focus: draft })} onReset={reset} label="Save focus" />}
        >
          <div role="group" aria-label="What you use Isowo for" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {FOCUS_OPTIONS.map((option) => {
              const on = draft.includes(option.id)
              return (
                <button
                  key={option.id}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => toggle(option.id)}
                  className={cn('relative flex items-start gap-3 rounded-xl border p-4 text-left transition-colors duration-150', on ? 'border-primary bg-primary-soft' : 'border-card-border hover:border-primary/40 hover:bg-muted/40')}
                >
                  <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-lg', on ? 'bg-primary text-primary-foreground' : 'bg-primary-soft text-primary')}><option.icon className="size-5" /></span>
                  <span className="min-w-0 pr-5">
                    <span className="block text-[15px] font-semibold leading-6">{option.title}</span>
                    <span className="block text-[13px] leading-5 text-muted-foreground">{option.text}</span>
                  </span>
                  {on && <Check className="absolute right-3 top-3 size-4 text-primary" />}
                </button>
              )
            })}
          </div>
        </SettingsSection>

        <SettingsSection title="Tools in your menu" description="Extra tools join the sidebar as you start using each part of the app, so the menu stays short on day one.">
          <ToggleRow
            id="focus-show-all"
            label="Show every tool now"
            description="Puts all twelve extra tools in the menu straight away, before you have data for them."
            checked={showAll}
            disabled={saveTools.isPending}
            onCheckedChange={(showAllTools) => saveTools.mutate({ showAllTools })}
            className="rounded-xl bg-muted/50 p-4"
          />
          <ul className="divide-y divide-border">
            {(unlocks.data?.groups ?? []).map((group) => (
              <li key={group.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap gap-1.5">
                    {group.tools.map((tool) => {
                      const Icon = TOOL_ICONS[tool.id]
                      return <Badge key={tool.id} variant="neutral">{Icon && <Icon />} {tool.name}</Badge>
                    })}
                  </div>
                  <p className="mt-2 text-[13px] leading-5 text-muted-foreground">{group.explanation}</p>
                </div>
                {group.unlocked ? (
                  <Badge variant="success" shape="pill" className="self-start md:self-center"><Check /> In your menu</Badge>
                ) : (
                  <Link to={group.href} className="inline-flex shrink-0 items-center gap-1.5 self-start text-sm font-semibold text-primary hover:underline md:self-center">
                    <LockKeyhole className="size-4" /> {group.actionLabel} <ArrowRight className="size-4" />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </SettingsSection>
      </div>
    </SettingsShell>
  )
}
