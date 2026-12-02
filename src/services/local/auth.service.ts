import type { BusinessSetup, ID, PublicUser, Session, SessionContext, User } from '@/types'
import { addDays } from '@/utils/date'
import { digestPassword, newSalt } from '@/utils/hash'
import { newId } from '@/utils/id'
import { appendActivity } from './activity.service'
import { nowIso, readDb, respond, ServiceError, writeDb, type Database } from './db'
import { DEFAULT_EXPENSE_CATEGORIES, defaultSettings, TRIAL_DAYS } from '../defaults'
import { clearSession, getSession, setSession } from './session'

export interface SignUpInput {
  fullName: string
  businessName: string
  email: string
  dialCode?: string
  phone?: string
  address?: string
  password: string
  setup: BusinessSetup
  referralCode?: string
}

export type LoginIdentifier = { kind: 'email'; email: string } | { kind: 'phone'; dialCode: string; phone: string }

/** One message for every failed login, so the form never reveals which accounts exist. */
export const LOGIN_FAILED_MESSAGE = 'Those details did not match an account. Check them and try again.'

const digits = (value: string) => value.replace(/\D/g, '').replace(/^0+/, '')

function toPublic(user: User): PublicUser {
  const { passwordDigest: _digest, passwordSalt: _salt, ...rest } = user
  return rest
}

function buildContext(db: Database, session: Session): SessionContext | null {
  const user = db.users.find((u) => u.id === session.userId)
  const business = db.businesses.find((b) => b.id === session.businessId)
  if (!user || !business) return null
  const stores = db.stores.filter((s) => s.businessId === business.id && !s.archived)
  const store = stores.find((s) => s.id === session.storeId) ?? stores[0]
  if (!store) return null
  return {
    user: toPublic(user),
    business,
    store,
    stores,
    businesses: db.businesses.filter((b) => user.businessIds.includes(b.id)),
    staff: db.staff.find((s) => s.businessId === business.id && s.userId === user.id) ?? null,
  }
}

export async function getSessionContext(): Promise<SessionContext | null> {
  const session = getSession()
  if (!session) return respond(null, 0)
  return respond(buildContext(readDb(), session), 60)
}

export async function signUp(input: SignUpInput): Promise<SessionContext> {
  const email = input.email.trim().toLowerCase()
  if (readDb().users.some((u) => u.email === email)) {
    throw new ServiceError('We could not create that account. Try logging in instead.', 'conflict')
  }
  // NOTE(backend): hash on the server. This digest exists only so the sample
  // database never holds a plain password.
  const passwordSalt = newSalt()
  const passwordDigest = await digestPassword(input.password, passwordSalt)
  const now = nowIso()
  const userId = newId()
  const businessId = newId()
  const storeId = newId()

  const context = writeDb((db) => {
    const fullName = input.fullName.trim()
    const businessName = input.businessName.trim()
    db.users.push({
      id: userId, fullName, email, dialCode: input.dialCode, phone: input.phone ? digits(input.phone) : undefined,
      passwordDigest, passwordSalt, businessIds: [businessId], createdAt: now,
    })
    db.businesses.push({
      id: businessId, name: businessName, ownerId: userId, email, phone: input.phone, address: input.address?.trim() || undefined,
      setup: input.setup, focus: [], referralCode: input.referralCode?.trim().toUpperCase() || undefined, plan: 'solo',
      trialEndsAt: addDays(new Date(), TRIAL_DAYS).toISOString(), currency: 'NGN', showAllTools: false, createdAt: now, updatedAt: now,
    })
    db.stores.push({ id: storeId, businessId, name: businessName, code: 'MAIN', address: input.address?.trim() || undefined, archived: false, createdAt: now, updatedAt: now })
    db.counters[`staff:${storeId}`] = 1
    db.staff.push({
      id: newId(), businessId, storeId, userId, staffCode: 'MAIN-001', fullName, email, phone: input.phone, role: 'owner',
      accountStatus: 'active', monthlySalary: 0, commissionRate: 0, transportAllowance: 0, createdAt: now, updatedAt: now,
    })
    db.customers.push({ id: newId(), businessId, code: 'WALK-IN', name: 'Walk-in Customer', tag: 'Walk-in', isWalkIn: true, archived: false, createdAt: now, updatedAt: now })
    DEFAULT_EXPENSE_CATEGORIES.forEach((name) => db.expenseCategories.push({ id: newId(), businessId, name, builtIn: true, createdAt: now }))
    db.settings.push(defaultSettings(businessId, storeId))

    const session: Session = { userId, businessId, storeId, startedAt: now }
    setSession(session)
    appendActivity(db, { action: 'CREATE', resourceType: 'Business', resourceId: businessId, summary: `Created ${businessName}` })
    appendActivity(db, { action: 'AUTH_ATTEMPT', resourceType: 'Session', summary: 'Signed up and logged in' })
    return buildContext(db, session)
  })
  if (!context) throw new ServiceError('Something went wrong while creating the account.')
  return respond(context, 500)
}

function findUser(db: Database, identifier: LoginIdentifier): User | undefined {
  if (identifier.kind === 'email') {
    const email = identifier.email.trim().toLowerCase()
    return db.users.find((u) => u.email === email)
  }
  const phone = digits(identifier.phone)
  return phone ? db.users.find((u) => u.phone === phone && (u.dialCode ?? '+234') === identifier.dialCode) : undefined
}

export async function login(identifier: LoginIdentifier, password: string): Promise<SessionContext> {
  const user = findUser(readDb(), identifier)
  // Always compute a digest so a missing account takes as long as a wrong password.
  const digest = await digestPassword(password, user?.passwordSalt ?? 'no-such-account')
  const ok = Boolean(user) && digest === user?.passwordDigest
  const businessId: ID | undefined = user?.businessIds[0]

  const context = writeDb((db) => {
    if (!user || !businessId) return null
    const actor = { businessId, userId: user.id, userName: user.fullName, userEmail: user.email }
    if (!ok) {
      appendActivity(db, { action: 'AUTH_ATTEMPT', resourceType: 'Session', status: 'failed', summary: 'Wrong password' }, actor)
      return null
    }
    const previous = getSession()
    const store =
      db.stores.find((s) => s.id === previous?.storeId && s.businessId === businessId && !s.archived) ??
      db.stores.find((s) => s.businessId === businessId && !s.archived)
    if (!store) return null
    const session: Session = { userId: user.id, businessId, storeId: store.id, startedAt: nowIso() }
    setSession(session)
    appendActivity(db, { action: 'AUTH_ATTEMPT', resourceType: 'Session', summary: 'Logged in' }, actor)
    return buildContext(db, session)
  })
  await respond(null, 450)
  if (!context) throw new ServiceError(LOGIN_FAILED_MESSAGE, 'invalid_credentials')
  return context
}

export async function logout(): Promise<void> {
  writeDb((db) => appendActivity(db, { action: 'LOGOUT', resourceType: 'Session', summary: 'Logged out' }))
  clearSession()
  return respond(undefined, 80)
}

/** Always resolves the same way, whether or not the account exists. */
export async function requestPasswordReset(_identifier: LoginIdentifier): Promise<void> {
  return respond(undefined, 600)
}

export async function switchStore(storeId: ID): Promise<SessionContext> {
  const session = getSession()
  const store = readDb().stores.find((s) => s.id === storeId && s.businessId === session?.businessId && !s.archived)
  if (!session || !store) throw new ServiceError('That store is not available.')
  const next = { ...session, storeId }
  setSession(next)
  const context = buildContext(readDb(), next)
  if (!context) throw new ServiceError('That store is not available.')
  return respond(context)
}

export async function switchBusiness(businessId: ID): Promise<SessionContext> {
  const session = getSession()
  const db = readDb()
  const user = db.users.find((u) => u.id === session?.userId)
  const store = db.stores.find((s) => s.businessId === businessId && !s.archived)
  if (!session || !user || !user.businessIds.includes(businessId) || !store) throw new ServiceError('That business is not available.')
  const next = { ...session, businessId, storeId: store.id }
  setSession(next)
  const context = buildContext(db, next)
  if (!context) throw new ServiceError('That business is not available.')
  return respond(context)
}

/** Settings → Business profile → Change password. */
export async function changePassword(input: { current: string; next: string }): Promise<void> {
  const session = getSession()
  const user = readDb().users.find((u) => u.id === session?.userId)
  if (!session || !user) throw new ServiceError('You are signed out. Log in to continue.', 'unauthenticated')
  const currentDigest = await digestPassword(input.current, user.passwordSalt)
  if (currentDigest !== user.passwordDigest) throw new ServiceError('Your current password is not right.', 'invalid_credentials')
  // NOTE(backend): hash on the server, as in signUp.
  const passwordSalt = newSalt()
  const passwordDigest = await digestPassword(input.next, passwordSalt)
  writeDb((db) => {
    const record = db.users.find((u) => u.id === user.id)
    if (!record) return
    record.passwordSalt = passwordSalt
    record.passwordDigest = passwordDigest
    appendActivity(db, { action: 'UPDATE', resourceType: 'Session', summary: 'Changed password' })
  })
  return respond(undefined, 300)
}
