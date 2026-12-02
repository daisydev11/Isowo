import { Check, X } from 'lucide-react'
import { cn } from '@/utils/cn'
import { PASSWORD_RULES } from '@/utils/password'

function Rule({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className={cn('flex items-start gap-2.5 text-[13px] leading-5', ok ? 'text-success' : 'text-destructive dark:text-red-300')}>
      {ok ? <Check className="mt-0.5 size-4 shrink-0" /> : <X className="mt-0.5 size-4 shrink-0" />}
      <span>{label}<span className="sr-only">{ok ? ' (met)' : ' (not met)'}</span></span>
    </li>
  )
}

/** Live checklist shown as soon as the user types a password. */
export function PasswordRulesPanel({ password, confirm }: { password: string; confirm: string }) {
  const match = confirm.length > 0 ? password === confirm : null
  return (
    <div className="rounded-xl border border-card-border bg-muted/50 px-4 py-3.5" aria-live="polite">
      <p className="text-[13px] font-semibold">Password Security Requirements:</p>
      <ul className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2">
        {PASSWORD_RULES.map((rule) => <Rule key={rule.id} ok={rule.test(password)} label={rule.label} />)}
      </ul>
      <div className="mt-2.5 border-t border-border pt-2.5">
        {match === null ? (
          <p className="flex items-center gap-2.5 text-[13px] text-muted-foreground">
            <span className="mx-1 size-2 rounded-full bg-muted-foreground/40" /> Passwords match
          </p>
        ) : (
          <ul><Rule ok={match} label="Passwords match" /></ul>
        )}
      </div>
    </div>
  )
}
