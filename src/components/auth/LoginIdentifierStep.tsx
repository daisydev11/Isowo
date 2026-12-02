import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FormField } from '@/components/shared/FormField'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SegmentedControl } from '@/components/ui/segmented'
import { paths } from '@/navigation/paths'
import { capabilities, type LoginIdentifier } from '@/services'
import { DialCodeSelect } from './DialCodeSelect'
import { EMAIL_PATTERN } from './signupValidation'

export interface LoginIdentifierStepProps {
  initial: LoginIdentifier | null
  onContinue: (identifier: LoginIdentifier) => void
}

/** Step 1: choose Phone or Email and enter it. */
export function LoginIdentifierStep({ initial, onContinue }: LoginIdentifierStepProps) {
  const [mode, setMode] = useState<'phone' | 'email'>(capabilities.phoneLogin ? initial?.kind ?? 'phone' : 'email')
  const [dialCode, setDialCode] = useState(initial?.kind === 'phone' ? initial.dialCode : '+234')
  const [phone, setPhone] = useState(initial?.kind === 'phone' ? initial.phone : '')
  const [email, setEmail] = useState(initial?.kind === 'email' ? initial.email : '')
  const [error, setError] = useState<string | null>(null)

  const filled = mode === 'phone' ? phone.trim().length > 0 : email.trim().length > 0

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (mode === 'phone') {
      const digits = phone.replace(/\D/g, '')
      if (digits.length < 7 || digits.length > 15) {
        setError('Enter a valid phone number')
        document.getElementById('login-phone')?.focus()
        return
      }
      onContinue({ kind: 'phone', dialCode, phone })
    } else {
      if (!EMAIL_PATTERN.test(email.trim())) {
        setError('Enter a valid email address, like you@example.com')
        document.getElementById('login-email')?.focus()
        return
      }
      onContinue({ kind: 'email', email: email.trim() })
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mx-auto w-full max-w-[350px]">
      <h1 className="text-center text-[28px] font-bold leading-9 tracking-[-0.8px]">Log in</h1>
      <p className="mt-2 text-center text-[15px] text-muted-foreground">{capabilities.phoneLogin ? 'Enter the phone number or email you signed up with.' : 'Enter the email address you signed up with.'}</p>
      {/* Phone log-in needs an SMS provider. Until one is chosen it shows in the browser-only demo alone. */}
      {capabilities.phoneLogin && (
        <SegmentedControl
          size="lg"
          aria-label="Log in with"
          className="mt-6"
          value={mode}
          onValueChange={(next) => { setMode(next); setError(null) }}
          options={[{ value: 'phone', label: 'Phone' }, { value: 'email', label: 'Email' }]}
        />
      )}
      <div className="mt-6">
        {mode === 'phone' ? (
          <div className="grid grid-cols-[96px_1fr] gap-2">
            <FormField label="Country" htmlFor="login-dial">
              <DialCodeSelect id="login-dial" value={dialCode} onChange={setDialCode} />
            </FormField>
            <FormField label="Phone number" htmlFor="login-phone" error={error}>
              <Input id="login-phone" fieldSize="lg" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="801 234 5678" value={phone} invalid={Boolean(error)} onChange={(e) => { setPhone(e.target.value); setError(null) }} />
            </FormField>
          </div>
        ) : (
          <FormField label="Email address" htmlFor="login-email" error={error}>
            <Input id="login-email" fieldSize="lg" type="email" autoComplete="email" placeholder="you@example.com" value={email} invalid={Boolean(error)} onChange={(e) => { setEmail(e.target.value); setError(null) }} />
          </FormField>
        )}
      </div>
      <Button type="submit" size="lg" className="mt-5 w-full" faded={!filled}>Continue</Button>
      <p className="mt-5 text-center text-sm text-muted-foreground">
        New to Isowo? <Link to={paths.signUp} className="font-semibold text-primary underline underline-offset-4">Create a free account</Link>
      </p>
    </form>
  )
}
