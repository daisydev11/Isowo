import type { BankAccount, CapitalAsset, CustomRole, ID, NotificationPreferences, PaymentMethod, RolePermissions, Settings, ShopListing, StaffRole, StoreSettings } from '@/types'
import { DEFAULT_NOTIFICATION_PREFERENCES } from '@/types'
import { dayKey } from '@/utils/date'
import { ServiceError } from '../errors'
import type { SettingsPatch, StoreSettingsPatch } from '../local/settings.service'
import { ctx } from './context'
import { db, defined, opt, run, runOne } from './core'
import { syncBankAccounts, toStoreSettings, type BankAccountRow, type StoreSettingsRow } from './settings.store'

interface BusinessSettingsRow { business_id: string; staff_profile_fields: Settings['staffProfileFields']; shop: ShopListing; sample_data_loaded_at: string | null; updated_at: string }
interface CapitalAssetRow { id: string; name: string; kind: 'capital' | 'asset'; amount: number | string; entry_date: string; note: string | null }
interface PreferencesRow { low_stock: boolean; daily_summary: boolean; credit_due: boolean; staff_activity: boolean; product_news: boolean }

const toAsset = (r: CapitalAssetRow): CapitalAsset => ({ id: r.id, name: r.name, kind: r.kind, amount: Number(r.amount), date: r.entry_date, note: opt(r.note) })

async function storeSettingsMap(businessId: ID): Promise<Record<ID, StoreSettings>> {
  const [rows, accounts] = await Promise.all([
    run<StoreSettingsRow[]>(db().from('store_settings').select('*').eq('business_id', businessId)),
    run<BankAccountRow[]>(db().from('bank_accounts').select('*').eq('business_id', businessId).order('created_at')),
  ])
  return Object.fromEntries(rows.map((r) => [r.store_id, toStoreSettings(r, accounts.filter((a) => a.store_id === r.store_id))]))
}

export async function getSettings(): Promise<Settings> {
  const { businessId } = await ctx()
  const [base, roles, customRoles, assets, stores] = await Promise.all([
    runOne<BusinessSettingsRow>(db().from('business_settings').select('*').eq('business_id', businessId).maybeSingle(), 'Settings not found.'),
    run<{ role: StaffRole; allowed: string[] }[]>(db().from('role_permissions').select('role, allowed').eq('business_id', businessId)),
    run<{ id: string; name: string; description: string | null; allowed: string[] }[]>(db().from('custom_roles').select('id, name, description, allowed').eq('business_id', businessId).order('created_at')),
    // Visible only to people who can open Settings; everyone else gets an empty list.
    run<CapitalAssetRow[]>(db().from('capital_assets').select('*').eq('business_id', businessId).order('entry_date', { ascending: false })),
    storeSettingsMap(businessId),
  ])
  const order: StaffRole[] = ['owner', 'manager', 'cashier', 'staff']
  return {
    businessId, stores,
    roles: order.flatMap((role): RolePermissions[] => { const found = roles.find((r) => r.role === role); return found ? [{ role, allowed: found.allowed }] : [] }),
    customRoles: customRoles.map((r): CustomRole => ({ id: r.id, name: r.name, description: opt(r.description), allowed: r.allowed })),
    staffProfileFields: base.staff_profile_fields ?? [], shop: base.shop, capitalAssets: assets.map(toAsset), sampleDataLoadedAt: base.sample_data_loaded_at, updatedAt: base.updated_at,
  }
}

/** Settings for the selected store (Store Settings group). */
export async function getStoreSettings(): Promise<StoreSettings> {
  const { businessId, storeId } = await ctx()
  const [row, accounts] = await Promise.all([
    runOne<StoreSettingsRow>(db().from('store_settings').select('*').eq('store_id', storeId).maybeSingle(), 'Store settings not found.'),
    run<BankAccountRow[]>(db().from('bank_accounts').select('*').eq('business_id', businessId).eq('store_id', storeId).order('created_at')),
  ])
  return toStoreSettings(row, accounts)
}

async function syncCustomRoles(businessId: ID, roles: CustomRole[]): Promise<void> {
  const existing = await run<{ id: string }[]>(db().from('custom_roles').select('id').eq('business_id', businessId))
  const gone = existing.filter((e) => !roles.some((r) => r.id === e.id)).map((e) => e.id)
  if (gone.length > 0) await run(db().from('custom_roles').delete().eq('business_id', businessId).in('id', gone))
  if (roles.length > 0) await run(db().from('custom_roles').upsert(roles.map((r) => ({ id: r.id, business_id: businessId, name: r.name.trim(), description: r.description ?? null, allowed: r.allowed })), { onConflict: 'id' }))
}

/** Role changes are for the owner only; the database refuses anyone else. `_summary` is unused: the database writes the log. */
export async function updateSettings(patch: SettingsPatch, _summary = 'Updated business settings'): Promise<Settings> {
  const { businessId } = await ctx()
  const base = defined({ staff_profile_fields: patch.staffProfileFields, shop: patch.shop })
  if (Object.keys(base).length > 0) await runOne<{ business_id: string }>(db().from('business_settings').update(base).eq('business_id', businessId).select('business_id').maybeSingle(), 'You do not have permission to change these settings.')
  if (patch.roles) {
    // The owner always has everything; that row is fixed.
    const rows = patch.roles.filter((r) => r.role !== 'owner').map((r) => ({ business_id: businessId, role: r.role, allowed: r.allowed }))
    if (rows.length > 0) await run(db().from('role_permissions').upsert(rows, { onConflict: 'business_id,role' }))
  }
  if (patch.customRoles) await syncCustomRoles(businessId, patch.customRoles)
  return getSettings()
}

export async function updateStoreSettings(patch: StoreSettingsPatch, _summary = 'Updated store settings'): Promise<StoreSettings> {
  const { businessId, storeId } = await ctx()
  const a = patch.attendance ?? {}
  const p = patch.payments ?? {}
  const changes: Record<string, unknown> = defined({
    receipt_footer: patch.receiptFooter, receipt_header: patch.receiptHeader, show_logo_on_receipt: patch.showLogoOnReceipt, show_tax_on_receipt: patch.showTaxOnReceipt,
    low_stock_alerts: patch.lowStockAlerts, default_reorder_level: patch.defaultReorderLevel, loyalty_enabled: patch.loyaltyEnabled, loyalty_points_per_thousand: patch.loyaltyPointsPerThousand,
    attendance_enabled: a.enabled, opening_time: a.openingTime, closing_time: a.closingTime, late_after_minutes: a.lateAfterMinutes, require_location: a.requireLocation, work_days: a.workDays,
    pay_day: patch.payRules?.payDay, commission_enabled: patch.payRules?.commissionEnabled, late_penalty: patch.payRules?.latePenalty,
    accepted_methods: p.acceptedMethods as PaymentMethod[] | undefined, payment_provider: p.provider,
  })
  if (patch.creditReminders) {
    const current = await runOne<Pick<StoreSettingsRow, 'credit_reminders'>>(db().from('store_settings').select('credit_reminders').eq('store_id', storeId).maybeSingle(), 'Store settings not found.')
    changes.credit_reminders = { ...current.credit_reminders, ...patch.creditReminders }
  }
  if (Object.keys(changes).length > 0) await runOne<{ store_id: string }>(db().from('store_settings').update(changes).eq('store_id', storeId).select('store_id').maybeSingle(), 'You do not have permission to change these settings.')
  if (p.bankAccounts) await syncBankAccounts(businessId, storeId, p.bankAccounts as BankAccount[])
  return getStoreSettings()
}

export async function addCapitalAsset(input: Omit<CapitalAsset, 'id'>): Promise<CapitalAsset> {
  const { businessId } = await ctx()
  return toAsset(await run<CapitalAssetRow>(db().from('capital_assets').insert({ business_id: businessId, name: input.name.trim(), kind: input.kind, amount: input.amount, entry_date: dayKey(input.date), note: input.note ?? null }).select('*').single()))
}

export async function removeCapitalAsset(id: ID): Promise<void> {
  const { businessId } = await ctx()
  await runOne<{ id: string }>(db().from('capital_assets').delete().eq('business_id', businessId).eq('id', id).select('id').maybeSingle(), 'Entry not found.')
}

// ------------------------------------------------- notification preferences
const toPrefs = (r: PreferencesRow): NotificationPreferences => ({ lowStock: r.low_stock, dailySummary: r.daily_summary, creditDue: r.credit_due, staffActivity: r.staff_activity, productNews: r.product_news })

/** The signed-in person's own choices for this business. */
export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  const { businessId, userId } = await ctx()
  const row = await run<PreferencesRow | null>(db().from('notification_preferences').select('*').eq('business_id', businessId).eq('user_id', userId).maybeSingle())
  return row ? toPrefs(row) : { ...DEFAULT_NOTIFICATION_PREFERENCES }
}

export async function updateNotificationPreferences(patch: Partial<NotificationPreferences>): Promise<NotificationPreferences> {
  const { businessId, userId } = await ctx()
  const next = { ...(await getNotificationPreferences()), ...patch }
  const row = await run<PreferencesRow | null>(db().from('notification_preferences').upsert({
    user_id: userId, business_id: businessId, low_stock: next.lowStock, daily_summary: next.dailySummary, credit_due: next.creditDue, staff_activity: next.staffActivity, product_news: next.productNews,
  }, { onConflict: 'user_id,business_id' }).select('*').maybeSingle())
  if (!row) throw new ServiceError('Your choice was not saved. Please try again.')
  return toPrefs(row)
}
