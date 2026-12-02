/**
 * Verification code, password reset and invitations for the browser-only mode.
 * No email is sent here: the screens behave as they do with Supabase, and any
 * six digits are accepted. Nothing in this file is security.
 */
import type { AccountState, BusinessSetup, ID, SessionContext } from '@/types'
import { digestPassword, newSalt } from '@/utils/hash'
import { getSessionContext, signUp, type LoginIdentifier, type SignUpInput } from './auth.service'
import { readDb, respond, ServiceError, writeDb } from './db'

export interface SignUpStart {
  email: string
  /** Set only when no verification step is needed. Always null in this mode. */
  context: SessionContext | null
}

let pendingSignUp: SignUpInput | null = null
let pendingReset: { email: string; verified: boolean } | null = null

const SIX_DIGITS = /^\d{6}$/

function demoNote(what: string): void {
  // A note for whoever is trying the demo, in the browser console only.
  console.info(`[Isowo demo] ${what} No email is sent in this mode: type any 6 digits.`)
}

function checkCode(code: string): void {
  if (!SIX_DIGITS.test(code.replace(/\s/g, ''))) throw new ServiceError('Enter all 6 digits of the code.', 'invalid_code')
}

/** Step 1 of sign-up: holds the details until the code screen is passed. */
export async function startSignUp(input: SignUpInput & { invited?: boolean }): Promise<SignUpStart> {
  const email = input.email.trim().toLowerCase()
  if (readDb().users.some((u) => u.email === email)) throw new ServiceError('We could not create that account. Try logging in instead.', 'conflict')
  pendingSignUp = { ...input, email }
  demoNote(`A verification code would be emailed to ${email}.`)
  return respond({ email, context: null }, 400)
}

/** Step 2 of sign-up: any six digits create the account. */
export async function verifySignUpCode(email: string, code: string): Promise<SessionContext> {
  checkCode(code)
  if (!pendingSignUp || pendingSignUp.email !== email.trim().toLowerCase()) throw new ServiceError('That sign-up has run out. Fill in the form again.', 'expired')
  const context = await signUp(pendingSignUp)
  pendingSignUp = null
  return context
}

export async function resendSignUpCode(email: string): Promise<void> {
  demoNote(`A new verification code would be emailed to ${email}.`)
  return respond(undefined, 400)
}

/** Opens the signed-in person's business. In this mode sign-up has already built it. */
export async function completeOnboarding(): Promise<SessionContext> {
  const context = await getSessionContext()
  if (!context) throw new ServiceError('You are signed out. Log in to continue.', 'unauthenticated')
  return context
}

/** Invitations need real accounts, so this mode has none to show. */
export async function getAccountState(): Promise<AccountState | null> {
  return respond(null, 0)
}

export async function acceptStaffInvite(_businessId: ID): Promise<SessionContext> {
  throw new ServiceError('Invitations are not available in this demo.', 'unsupported')
}

export async function createMyBusiness(_input: { businessName: string; setup: BusinessSetup }): Promise<SessionContext> {
  throw new ServiceError('Create an account to start a business.', 'unsupported')
}

export async function verifyPasswordResetCode(email: string, code: string): Promise<void> {
  checkCode(code)
  pendingReset = { email: email.trim().toLowerCase(), verified: true }
  return respond(undefined, 400)
}

export async function getPasswordResetState(): Promise<{ verified: boolean }> {
  return respond({ verified: Boolean(pendingReset?.verified) }, 0)
}

/** Sets the new password when the email belongs to an account; says nothing either way. */
export async function setNewPassword(password: string): Promise<void> {
  if (!pendingReset?.verified) throw new ServiceError('This reset has run out. Ask for a new code.', 'invalid_code')
  const email = pendingReset.email
  const passwordSalt = newSalt()
  const passwordDigest = await digestPassword(password, passwordSalt)
  writeDb((db) => {
    const record = db.users.find((u) => u.email === email)
    if (!record) return
    record.passwordSalt = passwordSalt
    record.passwordDigest = passwordDigest
  })
  pendingReset = null
  return respond(undefined, 400)
}

export type AuthEvent = 'signed_out'

/** Sessions in this mode never end on their own. */
export function onAuthEvent(_listener: (event: AuthEvent) => void): () => void {
  return () => undefined
}

/** Always resolves the same way, whether or not the account exists. */
export async function requestPasswordReset(identifier: LoginIdentifier): Promise<void> {
  if (identifier.kind === 'email') {
    pendingReset = { email: identifier.email.trim().toLowerCase(), verified: false }
    demoNote(`A password reset code would be emailed to ${identifier.email.trim()}.`)
  }
  return respond(undefined, 600)
}
