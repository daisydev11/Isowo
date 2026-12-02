import { ArrowLeft, MailCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { AUTH_POINTS, LOGIN_PANEL } from '@/components/auth/authCopy'
import { EMAIL_PATTERN } from '@/components/auth/signupValidation'
import { FormField } from '@/components/shared/FormField'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { paths } from '@/navigation/paths'
import { requestPasswordReset, type LoginIdentifier } from '@/services'

/** Reset request. The confirmation is the same whether or not the account exists. */
export default function ForgotPasswordPage() {
  const location = useLocation()
  const known = (location.state as { identifier?: LoginIdentifier } | null)?.identifier
  const [email, setEmail] = useState(known?.kind === 'email' ? known.email : '')
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError('Enter a valid email address, like you@example.com')
      document.getElementById('reset-email')?.focus()
      return
    }
    setSending(true)
    await requestPasswordReset({ kind: 'email', email: email.trim() })
    setSending(false)
    setSent(true)
  }

  return (
    <AuthLayout heading={LOGIN_PANEL.heading} lead={LOGIN_PANEL.lead} points={AUTH_POINTS}>
      <div className="mx-auto w-full max-w-[350px]">
        {sent ? (
          <div className="text-center" role="status">
            <span className="mx-auto flex size-14 items-center justify-center rounded-xl bg-primary-soft text-primary"><MailCheck className="size-6" /></span>
            <h1 className="mt-5 text-[28px] font-bold leading-9 tracking-[-0.8px]">Check your inbox</h1>
            <p className="mt-2 text-[15px] text-muted-foreground">If an account uses {email.trim()}, a reset link is on its way. It can take a few minutes to arrive.</p>
            <Button asChild size="lg" className="mt-6 w-full"><Link to={paths.login}>Back to log in</Link></Button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <h1 className="text-center text-[28px] font-bold leading-9 tracking-[-0.8px]">Reset your password</h1>
            <p className="mt-2 text-center text-[15px] text-muted-foreground">Enter your account email and we will send you a link to choose a new password.</p>
            <FormField label="Email address" htmlFor="reset-email" error={error} className="mt-6">
              <Input id="reset-email" fieldSize="lg" type="email" autoComplete="email" placeholder="you@example.com" value={email} invalid={Boolean(error)} onChange={(e) => { setEmail(e.target.value); setError(null) }} />
            </FormField>
            <Button type="submit" size="lg" className="mt-5 w-full" loading={sending} faded={!email.trim() && !sending}>Send reset link</Button>
            <p className="mt-6 text-center">
              <Link to={paths.login} className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-primary hover:underline"><ArrowLeft className="size-4" /> Back to log in</Link>
            </p>
          </form>
        )}
      </div>
    </AuthLayout>
  )
}
