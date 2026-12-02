/** Builds the SessionContext (user, business, store) from the signed-in Supabase user. */
import type { Business, ID, PublicUser, SessionContext } from '@/types'
import { opt, db, run } from './core'
import { clearContext, getSelection, setContext } from './context'
import { signedUrls } from './files'
import { toStaff, toStore } from './mappers'
import type { BusinessRow, ProfileRow, StaffRow, StoreRow, SubscriptionRow } from './rows'

export function toBusiness(r: BusinessRow, sub: SubscriptionRow | undefined, logoUrl: string | undefined): Business {
  return {
    id: r.id, name: r.name, ownerId: r.owner_id, email: r.email ?? '', phone: opt(r.phone), address: opt(r.address), logoUrl, businessType: opt(r.business_type),
    operatingHours: opt(r.operating_hours), setup: r.setup, focus: r.focus ?? [], referralCode: opt(r.referred_by_code), plan: sub?.plan ?? 'solo',
    trialEndsAt: sub?.trial_ends_at ?? r.created_at, currency: 'NGN', showAllTools: r.show_all_tools, createdAt: r.created_at, updatedAt: r.updated_at,
  }
}

export async function fetchBusinesses(ids: ID[]): Promise<Business[]> {
  if (ids.length === 0) return []
  const [rows, subs] = await Promise.all([
    run<BusinessRow[]>(db().from('businesses').select('*').in('id', ids)),
    run<SubscriptionRow[]>(db().from('subscriptions').select('business_id, plan, status, trial_ends_at').in('business_id', ids)),
  ])
  const logos = await signedUrls('logos', rows.map((r) => r.logo_path))
  return rows.map((r) => toBusiness(r, subs.find((s) => s.business_id === r.id), r.logo_path ? logos.get(r.logo_path) : undefined))
}

/** Null when nobody is signed in, or the person has no active place in any business yet. */
export async function loadSessionContext(): Promise<SessionContext | null> {
  const { data } = await db().auth.getSession()
  const authUser = data.session?.user
  if (!authUser) { clearContext(); return null }

  const memberships = await run<StaffRow[]>(db().from('staff_members').select('*').eq('user_id', authUser.id).eq('account_status', 'active').order('created_at'))
  if (memberships.length === 0) { clearContext(); return null }

  const selection = getSelection()
  const mine = memberships.find((m) => m.business_id === selection.businessId) ?? memberships[0]
  const [businesses, storeRows, extra, profile] = await Promise.all([
    fetchBusinesses(memberships.map((m) => m.business_id)),
    run<StoreRow[]>(db().from('stores').select('*').eq('business_id', mine.business_id).eq('archived', false).order('created_at')),
    run<{ store_id: string }[]>(db().from('staff_store_access').select('store_id').eq('staff_id', mine.id)),
    run<ProfileRow | null>(db().from('profiles').select('*').eq('id', authUser.id).maybeSingle()),
  ])
  const business = businesses.find((b) => b.id === mine.business_id)
  // Owners and "all stores" staff see every store; everyone else their home store plus any granted.
  const everyStore = mine.role === 'owner' || mine.all_stores
  const allowed = new Set([mine.store_id, ...extra.map((e) => e.store_id)])
  const stores = storeRows.filter((s) => everyStore || allowed.has(s.id)).map(toStore)
  const store = stores.find((s) => s.id === selection.storeId) ?? stores.find((s) => s.id === mine.store_id) ?? stores[0]
  if (!business || !store) { clearContext(); return null }

  const meta = (authUser.user_metadata ?? {}) as Record<string, unknown>
  const user: PublicUser = {
    id: authUser.id,
    fullName: profile?.full_name || (typeof meta.full_name === 'string' ? meta.full_name : '') || mine.full_name,
    email: authUser.email ?? profile?.email ?? mine.email,
    dialCode: opt(profile?.dial_code), phone: opt(profile?.phone),
    businessIds: memberships.map((m) => m.business_id), createdAt: authUser.created_at,
  }
  setContext({ userId: user.id, email: user.email, userName: user.fullName, businessId: business.id, storeId: store.id, staffId: mine.id, role: mine.role })
  return { user, business, store, stores, businesses, staff: toStaff(mine) }
}
