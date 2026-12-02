import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { AUTH_POINTS, SIGNUP_PANEL } from '@/components/auth/authCopy'
import { forgetPendingEmail, recallPendingEmail } from '@/components/auth/pendingEmail'
import { VerifyCodeForm } from '@/components/auth/VerifyCodeForm'
import { useAuth } from '@/hooks/useAuth'
import { paths } from '@/navigation/paths'
import { resendSignUpCode, ServiceError, verifySignUpCode } from '@/services'
import { firstName } from '@/utils/format'
import { notify } from '@/utils/toast'

interface VerifyState { email?: string; fromLogin?: boolean }

/** Sign-up, step 2: type the 6-digit code from the email. Also where an unverified person lands after logging in. */
export default function VerifyEmailPage() {
  const { adopt } = useAuth()
  const navigate = useNavigate()
  const state = (useLocation().state as VerifyState | null) ?? {}
  const email = state.email ?? recallPendingEmail()

  if (!email) return <Navigate to={paths.signUp} replace />

  const verify = async (code: string) => {
    try {
      const context = await verifySignUpCode(email, code)
      forgetPendingEmail()
      adopt(context)
      navigate(paths.dashboard, { replace: true })
      notify.success('Account created!', `Welcome to Isowo, ${firstName(context.user.fullName)}.`)
    } catch (error) {
      // The email is confirmed, but there is an invitation to answer or no business yet.
      if (error instanceof ServiceError && (error.code === 'invite_pending' || error.code === 'no_business')) {
        forgetPendingEmail()
        navigate(paths.joinBusiness, { replace: true })
        return
      }
      throw error
    }
  }

  return (
    <AuthLayout heading={SIGNUP_PANEL.heading} lead={SIGNUP_PANEL.lead} points={AUTH_POINTS}>
      <VerifyCodeForm
        title="Check your email"
        email={email}
        purpose="Type it below to confirm the address and open your account."
        submitLabel="Verify and continue"
        onVerify={verify}
        onResend={() => resendSignUpCode(email)}
        changeLabel="Change email"
        onChange={() => { forgetPendingEmail(); navigate(paths.signUp, { state: { email } }) }}
        notice={state.fromLogin ? 'Your email address has not been confirmed yet. We have sent you a new code.' : undefined}
      />
    </AuthLayout>
  )
}
