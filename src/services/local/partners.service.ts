import type { ID, Partner, PartnerKind } from '@/types'
import { newId } from '@/utils/id'
import { appendActivity } from './activity.service'
import { nowIso, readDb, respond, ServiceError, writeDb, type Database } from './db'
import { requireSession } from './session'

export interface PartnerInput {
  name: string
  kind: PartnerKind
  contactName?: string
  phone?: string
  email?: string
  address?: string
  notes?: string
}

function find(db: Database, id: ID, businessId: ID): Partner {
  const partner = db.partners.find((p) => p.id === id && p.businessId === businessId)
  if (!partner) throw new ServiceError('Partner not found.', 'not_found')
  return partner
}

export async function listPartners(options: { archived?: boolean } = {}): Promise<Partner[]> {
  const { businessId } = requireSession()
  const rows = readDb()
    .partners.filter((p) => p.businessId === businessId)
    .filter((p) => (options.archived === undefined ? true : p.archived === options.archived))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return respond(rows)
}

export async function getPartner(id: ID): Promise<Partner | null> {
  const { businessId } = requireSession()
  return respond(readDb().partners.find((p) => p.id === id && p.businessId === businessId) ?? null)
}

/** Internal: also used by the sample data loader. */
export function insertPartner(db: Database, businessId: ID, input: PartnerInput): Partner {
  const now = nowIso()
  const partner: Partner = { id: newId(), businessId, ...input, name: input.name.trim(), archived: false, createdAt: now, updatedAt: now }
  db.partners.push(partner)
  return partner
}

export async function createPartner(input: PartnerInput): Promise<Partner> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const partner = insertPartner(db, businessId, input)
      appendActivity(db, { action: 'CREATE', resourceType: 'Partner', resourceId: partner.id, summary: `Added ${partner.kind} ${partner.name}` })
      return partner
    }),
  )
}

export async function updatePartner(id: ID, patch: Partial<PartnerInput>): Promise<Partner> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const partner = find(db, id, businessId)
      Object.assign(partner, patch, { updatedAt: nowIso() })
      appendActivity(db, { action: 'UPDATE', resourceType: 'Partner', resourceId: id, summary: `Updated ${partner.name}` })
      return partner
    }),
  )
}

async function setArchived(id: ID, archived: boolean): Promise<Partner> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const partner = find(db, id, businessId)
      partner.archived = archived
      partner.updatedAt = nowIso()
      appendActivity(db, { action: archived ? 'ARCHIVE' : 'RESTORE', resourceType: 'Partner', resourceId: id, summary: `${archived ? 'Archived' : 'Restored'} ${partner.name}` })
      return partner
    }),
  )
}

export const archivePartner = (id: ID) => setArchived(id, true)
export const restorePartner = (id: ID) => setArchived(id, false)

export async function deletePartner(id: ID): Promise<void> {
  const { businessId } = requireSession()
  writeDb((db) => {
    const partner = find(db, id, businessId)
    db.partners = db.partners.filter((p) => p.id !== id)
    appendActivity(db, { action: 'DELETE', resourceType: 'Partner', resourceId: id, summary: `Deleted ${partner.name}` })
  })
  return respond(undefined)
}
