/** Log in, log out, session restore and password change against Supabase Auth. */
import type { ID, SessionContext } from '@/types'
import { ServiceError } from '../errors'
import type { LoginIdentifier, SignUpInput } from '../local/auth.service'
import { authError, LOGIN_FAILED_MESSAGE } from './auth.errors'
import { completeOnboarding, startSignUp } from './auth.flows'
import { clearContext, ctx, forgetSelection, getSelection, peekContext, setContextLoader, setSelection } from './context'
import { db, rpc } from './core'
import { sendDailyEmail, sendEmailQuietly } from './emails'
import { loadSessionContext } from './session'


export { LOGIN_FAILED_MESSAGE }

setContextLoader(loadSessionContext)

interface Throttle { allowed: boolean; remaining: number; retry_after_seconds: number }

function tooManyAttempts(state: Throttle): ServiceError {
  const minutes = Math.max(1, Math.ceil(state.retry_after_seconds / 60))
  return new ServiceError(`Too many attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}, or reset your password.`, 'too_many_attempts')
}

const DAY_MS = 86_400_000

/**
 * Asks for the "trial ending soon" email once a day while the trial has three days or
 * fewer to run. The server decides whether it is due and sends it to the owner once.
 * TODO(owner): a daily scheduled job would reach owners who do not open the app that week.
 */
function maybeTrialNotice(context: SessionContext): void {
  const left = new Date(context.business.trialEndsAt).getTime() - Date.now()
  if (left <= 0 || left > 3 * DAY_MS) return
  sendDailyEmail(`isowo.trialNoticeAsked.${context.business.id}`, { kind: 'trial_ending', businessId: context.business.id })
}

/** Session restore on load. Supabase keeps the session in the browser and refreshes its token by itself. */
export async function getSessionContext(): Promise<SessionContext | null> {
  const context = await loadSessionContext()
  if (context) maybeTrialNotice(context)
  return context
}

/** Kept for callers that create the account in one step; the sign-up screen uses startSignUp and the code screen. */
export async function signUp(input: SignUpInput): Promise<SessionContext> {
  const started = await startSignUp(input)
  if (started.context) return started.context
  throw new ServiceError('Enter the code we emailed you to finish creating your account.', 'verification_required')
}

export async function login(identifier: LoginIdentifier, password: string): Promise<SessionContext> {
  if (identifier.kind !== 'email') throw new ServiceError('Logging in with a phone number is not available yet. Use your email address.', 'unsupported')
  const email = identifier.email.trim().toLowerCase()

  const before = await rpc<Throttle>('check_login_allowed', { p_identifier: email })
  if (!before.allowed) throw tooManyAttempts(before)

  const { error } = await db().auth.signInWithPassword({ email, password })
  if (error) {
    if (error.code === 'email_not_confirmed') {
      // Send a fresh code so the verification screen has something to accept.
      await db().auth.resend({ type: 'signup', email }).catch(() => undefined)
      throw authError(error)
    }
    if (error.code === 'invalid_credentials') {
      const after = await rpc<Throttle>('record_failed_login', { p_identifier: email }).catch(() => null)
      if (after && !after.allowed) throw tooManyAttempts(after)
    }
    throw authError(error, 'We could not log you in. Please try again.')
  }

  await rpc('clear_login_attempts').catch(() => undefined)
  // Throws invite_pending or no_business when there is nothing to open yet; the session stays.
  const context = await completeOnboarding()
  await rpc('record_activity', { p_business_id: context.business.id, p_action: 'AUTH_ATTEMPT', p_resource_type: 'Session', p_summary: 'Logged in' }).catch(() => undefined)
  return context
}

export async function logout(): Promise<void> {
  const current = peekContext()
  if (current) await rpc('record_activity', { p_business_id: current.businessId, p_action: 'LOGOUT', p_resource_type: 'Session', p_summary: 'Logged out' }).catch(() => undefined)
  // This device only: other phones and laptops stay signed in.
  await db().auth.signOut({ scope: 'local' }).catch(() => undefined)
  clearContext()
}

async function reload(message: string): Promise<SessionContext> {
  const context = await loadSessionContext()
  if (!context) throw new ServiceError(message)
  return context
}

export async function switchStore(storeId: ID): Promise<SessionContext> {
  const current = await ctx()
  const previous = getSelection()
  setSelection({ businessId: current.businessId, storeId })
  const context = await reload('That store is not available.')
  if (context.store.id !== storeId) {
    setSelection(previous)
    await loadSessionContext()
    throw new ServiceError('That store is not available.')
  }
  return context
}

export async function switchBusiness(businessId: ID): Promise<SessionContext> {
  await ctx()
  const previous = getSelection()
  setSelection({ businessId })
  const context = await reload('That business is not available.')
  if (context.business.id !== businessId) {
    setSelection(previous)
    await loadSessionContext()
    throw new ServiceError('That business is not available.')
  }
  return context
}

/** Settings → Business profile → Change password. The current password is checked first. */
export async function changePassword(input: { current: string; next: string }): Promise<void> {
  const { email } = await ctx()
  const check = await db().auth.signInWithPassword({ email, password: input.current })
  if (check.error) {
    if (check.error.code === 'invalid_credentials') throw new ServiceError('Your current password is not right.', 'invalid_credentials')
    throw authError(check.error)
  }
  const { error } = await db().auth.updateUser({ password: input.next })
  if (error) throw authError(error, 'Your password was not changed. Please try again.')
  sendEmailQuietly({ kind: 'password_changed' })
}

export type AuthEvent = 'signed_out'

/** Tells the app when the session ends on its own (token could not be refreshed, signed out in another tab). */
export function onAuthEvent(listener: (event: AuthEvent) => void): () => void {
  const { data } = db().auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') {
      clearContext()
      forgetSelection()
      listener('signed_out')
    }
  })
  return () => data.subscription.unsubscribe()
}
