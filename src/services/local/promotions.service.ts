import type { ID, Promotion, PromotionType } from '@/types'
import { newId } from '@/utils/id'
import { appendActivity } from './activity.service'
import { nowIso, readDb, respond, ServiceError, writeDb, type Database } from './db'
import { promotionIsLive } from './sales.core'
import { requireSession } from './session'

export interface PromotionInput {
  name: string
  code?: string
  type: PromotionType
  value: number
  startsAt?: string
  endsAt?: string
  active?: boolean
}

function find(db: Database, id: ID, businessId: ID): Promotion {
  const promotion = db.promotions.find((p) => p.id === id && p.businessId === businessId)
  if (!promotion) throw new ServiceError('Promotion not found.', 'not_found')
  return promotion
}

export async function listPromotions(options: { archived?: boolean; liveOnly?: boolean } = {}): Promise<Promotion[]> {
  const { businessId } = requireSession()
  const rows = readDb()
    .promotions.filter((p) => p.businessId === businessId)
    .filter((p) => (options.archived === undefined ? true : p.archived === options.archived))
    .filter((p) => (options.liveOnly ? promotionIsLive(p) : true))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return respond(rows)
}

export async function getPromotion(id: ID): Promise<Promotion | null> {
  const { businessId } = requireSession()
  return respond(readDb().promotions.find((p) => p.id === id && p.businessId === businessId) ?? null)
}

/** Internal: also used by the sample data loader. */
export function insertPromotion(db: Database, businessId: ID, input: PromotionInput): Promotion {
  const now = nowIso()
  const promotion: Promotion = {
    id: newId(), businessId, name: input.name.trim(), code: input.code?.trim().toUpperCase() || undefined, type: input.type,
    value: input.value, startsAt: input.startsAt, endsAt: input.endsAt, active: input.active ?? true, archived: false, createdAt: now, updatedAt: now,
  }
  db.promotions.push(promotion)
  return promotion
}

export async function createPromotion(input: PromotionInput): Promise<Promotion> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const promotion = insertPromotion(db, businessId, input)
      appendActivity(db, { action: 'CREATE', resourceType: 'Promotion', resourceId: promotion.id, summary: `Added promotion ${promotion.name}` })
      return promotion
    }),
  )
}

export async function updatePromotion(id: ID, patch: Partial<PromotionInput>): Promise<Promotion> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const promotion = find(db, id, businessId)
      Object.assign(promotion, patch, { updatedAt: nowIso() })
      appendActivity(db, { action: 'UPDATE', resourceType: 'Promotion', resourceId: id, summary: `Updated promotion ${promotion.name}` })
      return promotion
    }),
  )
}

async function setArchived(id: ID, archived: boolean): Promise<Promotion> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const promotion = find(db, id, businessId)
      promotion.archived = archived
      promotion.updatedAt = nowIso()
      appendActivity(db, { action: archived ? 'ARCHIVE' : 'RESTORE', resourceType: 'Promotion', resourceId: id, summary: `${archived ? 'Archived' : 'Restored'} promotion ${promotion.name}` })
      return promotion
    }),
  )
}

export const archivePromotion = (id: ID) => setArchived(id, true)
export const restorePromotion = (id: ID) => setArchived(id, false)

export async function deletePromotion(id: ID): Promise<void> {
  const { businessId } = requireSession()
  writeDb((db) => {
    const promotion = find(db, id, businessId)
    db.promotions = db.promotions.filter((p) => p.id !== id)
    appendActivity(db, { action: 'DELETE', resourceType: 'Promotion', resourceId: id, summary: `Deleted promotion ${promotion.name}` })
  })
  return respond(undefined)
}
