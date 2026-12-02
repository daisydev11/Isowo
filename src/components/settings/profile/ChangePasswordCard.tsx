import { Check, Circle } from 'lucide-react'
import { useState } from 'react'
import { FormField } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { PasswordInput } from '@/components/ui/input'
import { useAppMutation } from '@/hooks/useAppMutation'
import { changePassword } from '@/services'
import { cn } from '@/utils/cn'
import { firstPasswordError, PASSWORD_RULES } from '@/utils/password'
import { SettingsSection } from '../SettingsShell'
import { useValidation, type Rules } from '../useDraft'

interface Values { current: string; next: string; confirm: string }
const EMPTY: Values = { current: '', next: '', confirm: '' }

const RULES: Rules<Values> = {
  current: (v) => (v.current ? null : 'Enter your current password'),
  next: (v) => firstPasswordError(v.next) ?? (v.next === v.current ? 'Choose a password you are not using now' : null),
  confirm: (v) => (v.confirm === v.next ? null : 'Passwords do not match'),
}

/** Current password, a new one that meets the sign-up rules, then the new one again. */
export function ChangePasswordCard() {
  const [values, setValues] = useState<Values>(EMPTY)
  const form = useValidation(values, RULES, 'password')
  const save = useAppMutation(changePassword, {
    success: () => ({ title: 'Password changed', detail: 'Use your new password the next time you log in.' }),
    errorTitle: 'Password not changed',
    onSuccess: () => { setValues(EMPTY); form.reset() },
  })
  const field = (key: keyof Values, label: string, placeholder: string, autoComplete: string) => (
    <FormField label={label} htmlFor={form.id(key)} error={form.error(key)}>
      <PasswordInput id={form.id(key)} value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} onBlur={form.blur(key)} invalid={Boolean(form.error(key))} placeholder={placeholder} autoComplete={autoComplete} />
    </FormField>
  )

  return (
    <SettingsSection title="Change password" description="This is the password for your own login, not for the whole business.">
      <form noValidate className="space-y-5" onSubmit={(event) => { event.preventDefault(); if (form.check()) save.mutate({ current: values.current, next: values.next }) }}>
        <div className="grid gap-5 md:grid-cols-3">
          {field('current', 'Current password', 'Your password now', 'current-password')}
          {field('next', 'New password', 'At least 8 characters', 'new-password')}
          {field('confirm', 'Confirm new password', 'Type it once more', 'new-password')}
        </div>
        <ul className="grid gap-x-6 gap-y-1.5 text-[13px] sm:grid-cols-2">
          {PASSWORD_RULES.map((rule) => {
            const met = rule.test(values.next)
            return (
              <li key={rule.id} className={cn('flex items-center gap-2', met ? 'text-success' : 'text-muted-foreground')}>
                {met ? <Check className="size-3.5" /> : <Circle className="size-3.5" />} {rule.label}
              </li>
            )
          })}
        </ul>
        <div className="flex justify-end">
          <Button type="submit" onMouseDown={(event) => event.preventDefault()} loading={save.isPending} faded={!values.current || !values.next || !values.confirm}>Change password</Button>
        </div>
      </form>
    </SettingsSection>
  )
}
