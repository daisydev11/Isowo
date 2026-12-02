import type { CapitalAsset, ID, NotificationPreferences, Settings, StoreSettings } from '@/types'
import { DEFAULT_NOTIFICATION_PREFERENCES } from '@/types'
import { newId } from '@/utils/id'
import { readJson, writeJson } from '@/utils/storage'
import { appendActivity } from './activity.service'
import { nowIso, respond, ServiceError, writeDb, type Database } from './db'
import { defaultSettings, defaultStoreSettings } from '../defaults'
import { requireSession } from './session'

/** Returns the settings record, creating defaults if an older record is missing. */
function ensure(db: Database, businessId: ID, storeId: ID): Settings {
  let settings = db.settings.find((s) => s.businessId === businessId)
  if (!settings) {
    settings = defaultSettings(businessId, storeId)
    db.settings.push(settings)
  }
  if (!settings.stores[storeId]) settings.stores[storeId] = defaultStoreSettings(storeId)
  return settings
}

export async function getSettings(): Promise<Settings> {
  const { businessId, storeId } = requireSession()
  return respond(writeDb((db) => ensure(db, businessId, storeId)))
}

/** Settings for the selected store (Store Settings group). */
export async function getStoreSettings(): Promise<StoreSettings> {
  const { businessId, storeId } = requireSession()
  return respond(writeDb((db) => ensure(db, businessId, storeId).stores[storeId]))
}

export type SettingsPatch = Partial<Pick<Settings, 'roles' | 'customRoles' | 'staffProfileFields' | 'shop'>>

export async function updateSettings(patch: SettingsPatch, summary = 'Updated business settings'): Promise<Settings> {
  const { businessId, storeId } = requireSession()
  return respond(
    writeDb((db) => {
      const settings = ensure(db, businessId, storeId)
      Object.assign(settings, patch, { updatedAt: nowIso() })
      appendActivity(db, { action: 'UPDATE', resourceType: 'Settings', resourceId: businessId, summary })
      return settings
    }),
  )
}

/** A shallow patch for top-level fields; nested groups are merged one level deep. */
export type StoreSettingsPatch = Partial<Omit<StoreSettings, 'storeId' | 'attendance' | 'creditReminders' | 'payments'>> & {
  attendance?: Partial<StoreSettings['attendance']>
  creditReminders?: Partial<StoreSettings['creditReminders']>
  payments?: Partial<StoreSettings['payments']>
}

export async function updateStoreSettings(patch: StoreSettingsPatch, summary = 'Updated store settings'): Promise<StoreSettings> {
  const { businessId, storeId } = requireSession()
  return respond(
    writeDb((db) => {
      const settings = ensure(db, businessId, storeId)
      const current = settings.stores[storeId]
      const { attendance, creditReminders, payments, ...rest } = patch
      settings.stores[storeId] = {
        ...current,
        ...rest,
        attendance: { ...current.attendance, ...attendance },
        creditReminders: { ...current.creditReminders, ...creditReminders },
        payments: { ...current.payments, ...payments },
      }
      settings.updatedAt = nowIso()
      appendActivity(db, { action: 'UPDATE', resourceType: 'Settings', resourceId: storeId, summary })
      return settings.stores[storeId]
    }),
  )
}

export async function addCapitalAsset(input: Omit<CapitalAsset, 'id'>): Promise<CapitalAsset> {
  const { businessId, storeId } = requireSession()
  return respond(
    writeDb((db) => {
      const entry: CapitalAsset = { ...input, id: newId() }
      ensure(db, businessId, storeId).capitalAssets.push(entry)
      appendActivity(db, { action: 'CREATE', resourceType: 'Settings', resourceId: entry.id, summary: `Added ${entry.kind} ${entry.name}` })
      return entry
    }),
  )
}

export async function removeCapitalAsset(id: ID): Promise<void> {
  const { businessId, storeId } = requireSession()
  writeDb((db) => {
    const settings = ensure(db, businessId, storeId)
    const entry = settings.capitalAssets.find((c) => c.id === id)
    if (!entry) throw new ServiceError('Entry not found.', 'not_found')
    settings.capitalAssets = settings.capitalAssets.filter((c) => c.id !== id)
    appendActivity(db, { action: 'DELETE', resourceType: 'Settings', resourceId: id, summary: `Removed ${entry.kind} ${entry.name}` })
  })
  return respond(undefined)
}

// ------------------------------------------------- notification preferences
const prefsKey = () => `isowo.notifications.${requireSession().userId}`

/** The signed-in person's own choices. Kept on this device in this mode. */
export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  return respond({ ...DEFAULT_NOTIFICATION_PREFERENCES, ...readJson<Partial<NotificationPreferences>>(prefsKey(), {}) }, 0)
}

export async function updateNotificationPreferences(patch: Partial<NotificationPreferences>): Promise<NotificationPreferences> {
  const next = { ...DEFAULT_NOTIFICATION_PREFERENCES, ...readJson<Partial<NotificationPreferences>>(prefsKey(), {}), ...patch }
  writeJson(prefsKey(), next)
  return respond(next, 0)
}
