import type { ID, ISODate } from './common'

export type BusinessSetup = 'solo' | 'staff' | 'multi'
export type PlanId = 'free' | 'solo' | 'staff' | 'multi'

export interface Business {
  id: ID
  name: string
  ownerId: ID
  email: string
  phone?: string
  address?: string
  logoUrl?: string
  /** e.g. "Retail shop". Set in Settings → Business profile. */
  businessType?: string
  operatingHours?: OperatingHours
  setup: BusinessSetup
  /** What the owner said they want help with first (Settings → Your focus). */
  focus: string[]
  referralCode?: string
  plan: PlanId
  trialEndsAt: ISODate
  currency: 'NGN'
  /** Set by "Show every tool now" in the Unlock more panel. */
  showAllTools: boolean
  createdAt: ISODate
  updatedAt: ISODate
}

export type WeekdayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'
/** Times are 24h HH:mm. */
export type OperatingHours = Record<WeekdayKey, { open: boolean; from: string; to: string }>

export interface Store {
  id: ID
  businessId: ID
  name: string
  /** Short code used as the prefix of staff IDs, e.g. MAIN. */
  code: string
  address?: string
  phone?: string
  archived: boolean
  createdAt: ISODate
  updatedAt: ISODate
}

export interface User {
  id: ID
  fullName: string
  email: string
  dialCode?: string
  phone?: string
  /** Salted SHA-256, sample database only. The real backend hashes on the server. */
  passwordDigest: string
  passwordSalt: string
  businessIds: ID[]
  createdAt: ISODate
}

/** A user as the UI sees it: never includes the digest or salt. */
export type PublicUser = Omit<User, 'passwordDigest' | 'passwordSalt'>

export interface Session {
  userId: ID
  businessId: ID
  storeId: ID
  startedAt: ISODate
}

export interface SessionContext {
  user: PublicUser
  business: Business
  store: Store
  stores: Store[]
  businesses: Business[]
  staff: import('./people').StaffMember | null
}

/** A business that has added the signed-in person as staff and is waiting for them to accept. */
export interface StaffInvite {
  businessId: ID
  businessName: string
  staffId: ID
  role: import('./people').StaffRole
}

/** Where a signed-in person stands when they have no business to open yet. */
export interface AccountState {
  email: string
  fullName: string
  invites: StaffInvite[]
  /** Business name typed at sign-up, when there was one. */
  pendingBusinessName: string | null
}
