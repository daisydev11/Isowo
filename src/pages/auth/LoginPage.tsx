import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { AUTH_POINTS, LOGIN_PANEL } from '@/components/auth/authCopy'
import { LoginIdentifierStep } from '@/components/auth/LoginIdentifierStep'
import { LoginPasswordStep } from '@/components/auth/LoginPasswordStep'
import { useAuth } from '@/hooks/useAuth'
import { paths } from '@/navigation/paths'
import type { LoginIdentifier } from '@/services'
import { notify } from '@/utils/toast'

export default function LoginPage() {
  const { session, isLoading, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [identifier, setIdentifier] = useState<LoginIdentifier | null>(null)
  const [step, setStep] = useState<1 | 2>(1)
  const [busy, setBusy] = useState(false)

  if (!isLoading && session && !busy) return <Navigate to={paths.dashboard} replace />

  const from = (location.state as { from?: string } | null)?.from
  const submit = async (password: string) => {
    if (!identifier) return
    setBusy(true)
    try {
      await login(identifier, password)
      navigate(from && from.startsWith('/app') ? from : paths.dashboard, { replace: true })
      notify.success('Welcome back!', 'Login successful.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout heading={LOGIN_PANEL.heading} lead={LOGIN_PANEL.lead} points={AUTH_POINTS}>
      {step === 2 && identifier ? (
        <LoginPasswordStep identifier={identifier} onChange={() => setStep(1)} onSubmit={submit} />
      ) : (
        <LoginIdentifierStep initial={identifier} onContinue={(next) => { setIdentifier(next); setStep(2) }} />
      )}
    </AuthLayout>
  )
}
