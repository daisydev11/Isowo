import { Navigate } from 'react-router-dom'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { AUTH_POINTS, SIGNUP_PANEL } from '@/components/auth/authCopy'
import { SignUpForm } from '@/components/auth/SignUpForm'
import { useAuth } from '@/hooks/useAuth'
import { paths } from '@/navigation/paths'

export default function SignUpPage() {
  const { session, isLoading } = useAuth()
  if (!isLoading && session) return <Navigate to={paths.dashboard} replace />
  return (
    <AuthLayout heading={SIGNUP_PANEL.heading} lead={SIGNUP_PANEL.lead} points={AUTH_POINTS} align="top">
      <SignUpForm />
    </AuthLayout>
  )
}
