import type { Business, ID, Store } from '@/types'
import { newId } from '@/utils/id'
import { appendActivity } from './activity.service'
import { nowIso, readDb, respond, ServiceError, writeDb } from './db'
import { defaultStoreSettings } from '../defaults'
import { requireSession } from './session'

export type BusinessPatch = Partial<Pick<Business, 'name' | 'email' | 'phone' | 'address' | 'logoUrl' | 'setup' | 'focus' | 'plan' | 'businessType' | 'operatingHours' | 'showAllTools'>>

export async function getBusiness(): Promise<Business> {
  const { businessId } = requireSession()
  const business = readDb().businesses.find((b) => b.id === businessId)
  if (!business) throw new ServiceError('Business not found.', 'not_found')
  return respond(business)
}

export async function updateBusiness(patch: BusinessPatch): Promise<Business> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const business = db.businesses.find((b) => b.id === businessId)
      if (!business) throw new ServiceError('Business not found.', 'not_found')
      Object.assign(business, patch, { updatedAt: nowIso() })
      appendActivity(db, { action: 'UPDATE', resourceType: 'Business', resourceId: businessId, summary: 'Updated business details' })
      return business
    }),
  )
}

export interface StoreInput {
  name: string
  code?: string
  address?: string
  phone?: string
}

export async function listStores(options: { includeArchived?: boolean } = {}): Promise<Store[]> {
  const { businessId } = requireSession()
  return respond(readDb().stores.filter((s) => s.businessId === businessId && (options.includeArchived || !s.archived)))
}

export async function getStore(id: ID): Promise<Store | null> {
  const { businessId } = requireSession()
  return respond(readDb().stores.find((s) => s.id === id && s.businessId === businessId) ?? null)
}

export async function createStore(input: StoreInput): Promise<Store> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const now = nowIso()
      const code = (input.code || input.name).replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase() || 'STOR'
      const store: Store = { id: newId(), businessId, name: input.name.trim(), code, address: input.address, phone: input.phone, archived: false, createdAt: now, updatedAt: now }
      db.stores.push(store)
      const settings = db.settings.find((s) => s.businessId === businessId)
      if (settings) settings.stores[store.id] = defaultStoreSettings(store.id)
      appendActivity(db, { action: 'CREATE', resourceType: 'Store', resourceId: store.id, summary: `Added store ${store.name}` })
      return store
    }),
  )
}

export async function updateStore(id: ID, patch: Partial<StoreInput>): Promise<Store> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const store = db.stores.find((s) => s.id === id && s.businessId === businessId)
      if (!store) throw new ServiceError('Store not found.', 'not_found')
      Object.assign(store, patch, { updatedAt: nowIso() })
      appendActivity(db, { action: 'UPDATE', resourceType: 'Store', resourceId: id, summary: `Updated store ${store.name}` })
      return store
    }),
  )
}

export async function archiveStore(id: ID): Promise<Store> {
  const { businessId, storeId } = requireSession()
  return respond(
    writeDb((db) => {
      const store = db.stores.find((s) => s.id === id && s.businessId === businessId)
      if (!store) throw new ServiceError('Store not found.', 'not_found')
      if (id === storeId) throw new ServiceError('Switch to another store before archiving this one.')
      if (db.stores.filter((s) => s.businessId === businessId && !s.archived).length <= 1) throw new ServiceError('A business needs at least one open store.')
      store.archived = true
      store.updatedAt = nowIso()
      appendActivity(db, { action: 'ARCHIVE', resourceType: 'Store', resourceId: id, summary: `Archived store ${store.name}` })
      return store
    }),
  )
}

export async function restoreStore(id: ID): Promise<Store> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const store = db.stores.find((s) => s.id === id && s.businessId === businessId)
      if (!store) throw new ServiceError('Store not found.', 'not_found')
      store.archived = false
      store.updatedAt = nowIso()
      appendActivity(db, { action: 'RESTORE', resourceType: 'Store', resourceId: id, summary: `Restored store ${store.name}` })
      return store
    }),
  )
}
