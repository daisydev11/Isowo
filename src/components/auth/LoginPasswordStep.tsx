import { UserRound } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FormField } from '@/components/shared/FormField'
import { Button } from '@/components/ui/button'
import { PasswordInput } from '@/components/ui/input'
import { paths } from '@/navigation/paths'
import type { LoginIdentifier } from '@/services'

export interface LoginPasswordStepProps {
  identifier: LoginIdentifier
  onChange: () => void
  /** Resolves on success; rejects with the single generic login error. */
  onSubmit: (password: string) => Promise<void>
}

export const identifierText = (identifier: LoginIdentifier) => (identifier.kind === 'email' ? identifier.email : `${identifier.dialCode} ${identifier.phone}`)

/** Step 2: "Welcome back" with the Change chip and the password field. */
export function LoginPasswordStep({ identifier, onChange, onSubmit }: LoginPasswordStepProps) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!password) {
      setError('Enter your password')
      document.getElementById('login-password')?.focus()
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await onSubmit(password)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'We could not log you in.')
      setSubmitting(false)
      document.getElementById('login-password')?.focus()
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mx-auto w-full max-w-[350px]">
      <div className="flex items-center gap-3 rounded-xl bg-muted/70 px-3 py-2.5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-background"><UserRound className="size-[18px]" /></span>
        <span className="min-w-0 flex-1 break-all text-[15px] font-semibold leading-5">{identifierText(identifier)}</span>
        <button type="button" onClick={onChange} className="shrink-0 px-1.5 text-[15px] font-semibold text-primary hover:underline">Change</button>
      </div>
      <h1 className="mt-6 text-center text-[28px] font-bold leading-9 tracking-[-0.8px]">Welcome back</h1>
      <p className="mt-2 text-center text-[15px] text-muted-foreground">Type your password to open your business.</p>
      <FormField label="Password" htmlFor="login-password" error={error} className="mt-6">
        <PasswordInput id="login-password" fieldSize="lg" autoComplete="current-password" autoFocus placeholder="Enter password" value={password} invalid={Boolean(error)} onChange={(e) => { setPassword(e.target.value); setError(null) }} />
      </FormField>
      <Button type="submit" size="lg" className="mt-5 w-full" loading={submitting} faded={!password && !submitting}>Log in</Button>
      <p className="mt-6 text-center">
        <Link to={paths.forgotPassword} state={{ identifier }} className="text-[15px] font-semibold text-primary hover:underline">I forgot my password</Link>
      </p>
    </form>
  )
}
