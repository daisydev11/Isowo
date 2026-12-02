/** Sign-up with an emailed code, password reset, staff invitations and first-time set-up. */
import type { AccountState, BusinessSetup, ID, SessionContext, StaffInvite, StaffRole } from '@/types'
import { ServiceError } from '../errors'
import type { LoginIdentifier, SignUpInput } from '../local/auth.service'
import { authError } from './auth.errors'
import { setSelection } from './context'
import { db, rpc } from './core'
import { sendEmailQuietly, sendEmailSettled } from './emails'
import { loadSessionContext } from './session'

export interface SignUpStart {
  email: string
  /** Set only when the project does not ask for email confirmation: the account is ready. */
  context: SessionContext | null
}

interface Metadata { full_name?: string; business_name?: string; setup?: BusinessSetup; phone?: string; dial_code?: string; address?: string; referral_code?: string; invited?: boolean }
interface CreatedBusiness { business_id: string; store_id: string }
interface InviteRow { business_id: string; business_name: string; staff_id: string; role: StaffRole }

const origin = (): string => (typeof window === 'undefined' ? '' : window.location.origin)
const digits = (value: string) => value.replace(/\D/g, '').replace(/^0+/, '')
const cleanCode = (code: string): string => {
  const value = code.replace(/\D/g, '')
  if (value.length !== 6) throw new ServiceError('Enter all 6 digits of the code.', 'invalid_code')
  return value
}

/**
 * True while this tab holds a session that came from a reset code or reset link.
 * A reset link arrives as ...#access_token=...&type=recovery. It is read here, as
 * the app loads, because the Supabase client clears the address bar soon after.
 */
let recovering = typeof window !== 'undefined' && /(^|[#&?])type=recovery(&|$)/.test(window.location.hash + window.location.search)
try {
  db().auth.onAuthStateChange((event) => { if (event === 'PASSWORD_RECOVERY') recovering = true })
} catch {
  /* Supabase is not configured: these functions are never called. */
}

export async function startSignUp(input: SignUpInput & { invited?: boolean }): Promise<SignUpStart> {
  const email = input.email.trim().toLowerCase()
  const data: Metadata = {
    full_name: input.fullName.trim(), business_name: input.businessName.trim() || undefined, setup: input.setup, phone: input.phone ? digits(input.phone) : undefined,
    dial_code: input.phone ? input.dialCode : undefined, address: input.address?.trim() || undefined, referral_code: input.referralCode?.trim().toUpperCase() || undefined,
    invited: input.invited || undefined,
  }
  const result = await db().auth.signUp({ email, password: input.password, options: { data, emailRedirectTo: `${origin()}/auth/login` } })
  if (result.error) throw authError(result.error, 'We could not create that account. Please try again.')
  // Supabase answers "ok" for an address that already has an account, with no identities attached.
  if (result.data.user && (result.data.user.identities ?? []).length === 0) throw new ServiceError('We could not create that account. Try logging in instead.', 'conflict')
  return { email, context: result.data.session ? await completeOnboarding() : null }
}

export async function verifySignUpCode(email: string, code: string): Promise<SessionContext> {
  const { error } = await db().auth.verifyOtp({ email: email.trim().toLowerCase(), token: cleanCode(code), type: 'email' })
  if (error) throw authError(error, 'We could not check that code. Please try again.')
  return completeOnboarding()
}

export async function resendSignUpCode(email: string): Promise<void> {
  const { error } = await db().auth.resend({ type: 'signup', email: email.trim().toLowerCase() })
  if (error) throw authError(error, 'We could not send a new code. Please try again.')
}

async function listInvites(): Promise<StaffInvite[]> {
  const rows = await rpc<InviteRow[]>('list_my_invites')
  return rows.map((r) => ({ businessId: r.business_id, businessName: r.business_name, staffId: r.staff_id, role: r.role }))
}

async function createBusiness(meta: Metadata): Promise<SessionContext> {
  const created = await rpc<CreatedBusiness>('create_business_for_new_user', {
    p_business_name: meta.business_name, p_full_name: meta.full_name ?? null, p_setup: meta.setup ?? 'solo', p_phone: meta.phone ?? null,
    p_dial_code: meta.dial_code ?? null, p_address: meta.address ?? null, p_referral_code: meta.referral_code ?? null,
  })
  setSelection({ businessId: created.business_id, storeId: created.store_id })
  sendEmailQuietly({ kind: 'welcome', businessId: created.business_id })
  const context = await loadSessionContext()
  if (!context) throw new ServiceError('Your account was created but could not be opened. Log in to continue.')
  return context
}

/**
 * Called after every successful sign-in. Opens the person's business, or
 * creates it from the details they typed at sign-up, or reports that an
 * invitation is waiting (`invite_pending`) or that there is nothing to open (`no_business`).
 */
export async function completeOnboarding(): Promise<SessionContext> {
  const existing = await loadSessionContext()
  if (existing) return existing
  const { data } = await db().auth.getUser()
  if (!data.user) throw new ServiceError('You are signed out. Log in to continue.', 'unauthenticated')
  if ((await listInvites()).length > 0) throw new ServiceError('A business has invited you to join its team.', 'invite_pending')
  const meta = (data.user.user_metadata ?? {}) as Metadata
  if (meta.business_name && !meta.invited) return createBusiness(meta)
  throw new ServiceError('No business is linked to this login yet.', 'no_business')
}

/** For the "join a business" screen. Null when nobody is signed in. */
export async function getAccountState(): Promise<AccountState | null> {
  const { data } = await db().auth.getSession()
  const user = data.session?.user
  if (!user) return null
  const meta = (user.user_metadata ?? {}) as Metadata
  return { email: user.email ?? '', fullName: meta.full_name ?? '', invites: await listInvites(), pendingBusinessName: meta.business_name ?? null }
}

export async function acceptStaffInvite(businessId: ID): Promise<SessionContext> {
  await rpc('accept_staff_invite', { p_business_id: businessId })
  setSelection({ businessId })
  const context = await loadSessionContext()
  if (!context) throw new ServiceError('You have joined, but the business could not be opened. Log in again.')
  return context
}

/** For a signed-in person with no business and no invitation: start their own. */
export async function createMyBusiness(input: { businessName: string; setup: BusinessSetup }): Promise<SessionContext> {
  const { data } = await db().auth.getUser()
  const meta = (data.user?.user_metadata ?? {}) as Metadata
  return createBusiness({ ...meta, business_name: input.businessName.trim(), setup: input.setup })
}

/** Always resolves the same way, whether or not the account exists. */
export async function requestPasswordReset(identifier: LoginIdentifier): Promise<void> {
  if (identifier.kind !== 'email') return
  const { error } = await db().auth.resetPasswordForEmail(identifier.email.trim().toLowerCase(), { redirectTo: `${origin()}/auth/reset-password` })
  if (error && (error.code === 'over_email_send_rate_limit' || error.status === 429)) throw authError(error)
}

export async function verifyPasswordResetCode(email: string, code: string): Promise<void> {
  const { error } = await db().auth.verifyOtp({ email: email.trim().toLowerCase(), token: cleanCode(code), type: 'recovery' })
  if (error) throw authError(error, 'We could not check that code. Please try again.')
  recovering = true
}

/** Has this tab proved ownership of the email (by code or by the emailed link)? */
export async function getPasswordResetState(): Promise<{ verified: boolean }> {
  // Waits for the client to finish reading a reset link from the address bar.
  const { data } = await db().auth.getSession()
  return { verified: recovering && Boolean(data.session) }
}

export async function setNewPassword(password: string): Promise<void> {
  if (!(await getPasswordResetState()).verified) throw new ServiceError('This reset has run out. Ask for a new code.', 'invalid_code')
  const { error } = await db().auth.updateUser({ password })
  if (error) throw authError(error, 'Your password was not changed. Please try again.')
  recovering = false
  // Sent before signing out: the function needs the session.
  await sendEmailSettled({ kind: 'password_changed' })
  // Everyone logs in afresh with the new password, on every device.
  await db().auth.signOut({ scope: 'global' }).catch(() => undefined)
}
