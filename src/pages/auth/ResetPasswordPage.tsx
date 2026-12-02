import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { AUTH_POINTS, LOGIN_PANEL } from '@/components/auth/authCopy'
import { PasswordRulesPanel } from '@/components/auth/PasswordRulesPanel'
import { forgetPendingEmail, recallPendingEmail } from '@/components/auth/pendingEmail'
import { VerifyCodeForm } from '@/components/auth/VerifyCodeForm'
import { FormField } from '@/components/shared/FormField'
import { Button } from '@/components/ui/button'
import { PasswordInput } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { paths } from '@/navigation/paths'
import { getPasswordResetState, requestPasswordReset, setNewPassword, verifyPasswordResetCode } from '@/services'
import { firstPasswordError } from '@/utils/password'
import { errorMessage, notify } from '@/utils/toast'

const RESET_STATE = ['auth', 'reset-state'] as const

function NewPasswordForm({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [touched, setTouched] = useState(false)
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const passwordError = password || touched ? firstPasswordError(password) : null
  const confirmError = touched || confirm ? (!confirm ? (touched ? 'Confirm your password' : null) : confirm === password ? null : 'Passwords do not match') : null
  const valid = !firstPasswordError(password) && confirm === password

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setTouched(true)
    if (!valid) {
      document.getElementById(firstPasswordError(password) ? 'reset-password' : 'reset-confirm')?.focus()
      return
    }
    setSaving(true)
    setFailure(null)
    try {
      await setNewPassword(password)
      onDone()
    } catch (error) {
      setFailure(errorMessage(error, 'Your password was not changed. Please try again.'))
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mx-auto w-full max-w-[420px]">
      <h1 className="text-center text-[28px] font-bold leading-9 tracking-[-0.8px]">Set a new password</h1>
      <p className="mt-2 text-center text-[15px] text-muted-foreground">Choose a password you have not used here before. You will log in with it straight after.</p>
      <div className="mt-6 space-y-5">
        <FormField label="New password" htmlFor="reset-password" error={passwordError}>
          <PasswordInput id="reset-password" fieldSize="lg" autoComplete="new-password" autoFocus placeholder="Create a strong password" value={password} invalid={Boolean(passwordError)} onChange={(e) => setPassword(e.target.value)} />
        </FormField>
        <FormField label="Confirm new password" htmlFor="reset-confirm" error={confirmError}>
          <PasswordInput id="reset-confirm" fieldSize="lg" autoComplete="new-password" placeholder="Type it once more" value={confirm} invalid={Boolean(confirmError)} onChange={(e) => setConfirm(e.target.value)} />
        </FormField>
        {password.length > 0 && <PasswordRulesPanel password={password} confirm={confirm} />}
      </div>
      {failure && <p role="alert" className="mt-4 text-[13px] font-medium text-destructive dark:text-red-300">{failure}</p>}
      <Button type="submit" size="lg" className="mt-6 w-full" loading={saving} faded={!valid && !saving}>Save new password</Button>
    </form>
  )
}

/**
 * Password reset, steps 2 and 3: prove the email with the 6-digit code (or
 * arrive from the emailed link, already proven), then choose the new password.
 */
export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const client = useQueryClient()
  const state = (useLocation().state as { email?: string } | null) ?? {}
  const email = state.email ?? recallPendingEmail()
  const reset = useQuery({ queryKey: RESET_STATE, queryFn: getPasswordResetState, staleTime: 0, gcTime: 0 })

  const done = () => {
    forgetPendingEmail()
    client.removeQueries({ queryKey: RESET_STATE })
    navigate(paths.login, { replace: true })
    notify.success('Password changed', 'Log in with your new password.')
  }

  let content
  if (reset.isLoading) content = <div className="mx-auto w-full max-w-[370px] space-y-4" aria-busy><Skeleton className="mx-auto h-9 w-56" /><Skeleton className="h-14 w-full" /></div>
  else if (reset.data?.verified) content = <NewPasswordForm onDone={done} />
  else if (!email) return <Navigate to={paths.forgotPassword} replace />
  else {
    content = (
      <VerifyCodeForm
        title="Check your email"
        email={email}
        purpose="If that address has an account, the code is in its inbox. Type it below to choose a new password."
        submitLabel="Continue"
        onVerify={async (code) => { await verifyPasswordResetCode(email, code); await reset.refetch() }}
        onResend={() => requestPasswordReset({ kind: 'email', email })}
        changeLabel="Use a different email"
        onChange={() => { forgetPendingEmail(); navigate(paths.forgotPassword) }}
      />
    )
  }

  return <AuthLayout heading={LOGIN_PANEL.heading} lead={LOGIN_PANEL.lead} points={AUTH_POINTS}>{content}</AuthLayout>
}
