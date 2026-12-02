import { CalendarDays, CircleHelp, ShieldCheck, UserPlus, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useStoredState } from '@/hooks/useStoredState'
import { cn } from '@/utils/cn'

const STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: Users, title: 'Your whole team in one list', body: 'Every person who works in this store appears here with a staff ID. You, the owner, are always first and cannot be removed.' },
  { icon: UserPlus, title: 'Add someone in a minute', body: 'Press Add Staff, enter their name and email and pick a role. They show as Invite pending until they set up their login.' },
  { icon: ShieldCheck, title: 'Roles decide what they see', body: 'Managers, cashiers and staff each start with a sensible set of pages. Tick or untick pages for one person when you add or edit them.' },
  { icon: CalendarDays, title: 'Attendance and leavers', body: 'Attendance opens the clock-in rules for this store. When someone leaves, deactivate them: their sales history stays and you can bring them back later.' },
]

/** The "Quick tour" pill beside the Staff title, and the four-step walkthrough it opens. */
export function QuickTour() {
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState(0)
  const [seen, setSeen] = useStoredState('staff-tour-seen', false)
  const current = STEPS[step]
  const last = step === STEPS.length - 1

  const start = () => { setStep(0); setOpen(true); setSeen(true) }

  return (
    <>
      <button type="button" onClick={start} className="relative inline-flex h-8 items-center gap-1.5 rounded-full border border-primary/20 bg-primary-soft px-3 text-sm font-medium text-primary transition-colors hover:border-primary/40">
        <CircleHelp className="size-4" /> Quick tour
        {!seen && <span aria-label="New" className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-background bg-primary" />}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.6px] text-muted-foreground">Quick tour · {step + 1} of {STEPS.length}</p>
          <span className="mt-4 flex size-12 items-center justify-center rounded-xl border border-primary/15 bg-primary-soft text-primary"><current.icon className="size-6" /></span>
          <DialogTitle className="mt-4">{current.title}</DialogTitle>
          <DialogDescription className="mt-1.5 min-h-[80px] leading-5">{current.body}</DialogDescription>
          <div className="mt-5 flex items-center justify-between gap-3">
            <div className="flex gap-1.5" aria-hidden>
              {STEPS.map((item, index) => <span key={item.title} className={cn('h-1.5 rounded-full transition-all duration-200', index === step ? 'w-5 bg-primary' : 'w-1.5 bg-muted')} />)}
            </div>
            <div className="flex gap-2">
              {step > 0 && <Button variant="outline" size="sm" onClick={() => setStep(step - 1)}>Back</Button>}
              <Button size="sm" onClick={() => (last ? setOpen(false) : setStep(step + 1))}>{last ? 'Got it' : 'Next'}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
