import type { DateRange, ID, TaxCollectedRow, TaxRate } from '@/types'
import { inRange } from '@/utils/date'
import { newId } from '@/utils/id'
import { appendActivity } from './activity.service'
import { nowIso, readDb, respond, ServiceError, writeDb, type Database } from './db'
import { requireSession } from './session'

export interface TaxRateInput {
  name: string
  rate: number
  inclusive?: boolean
  active?: boolean
}

function find(db: Database, id: ID, businessId: ID): TaxRate {
  const rate = db.taxRates.find((t) => t.id === id && t.businessId === businessId)
  if (!rate) throw new ServiceError('Tax rate not found.', 'not_found')
  return rate
}

/** Tax rates belong to the selected store. */
export async function listTaxRates(options: { archived?: boolean } = {}): Promise<TaxRate[]> {
  const { businessId, storeId } = requireSession()
  const rows = readDb()
    .taxRates.filter((t) => t.businessId === businessId && t.storeId === storeId)
    .filter((t) => (options.archived === undefined ? true : t.archived === options.archived))
  return respond(rows)
}

export async function getTaxRate(id: ID): Promise<TaxRate | null> {
  const { businessId } = requireSession()
  return respond(readDb().taxRates.find((t) => t.id === id && t.businessId === businessId) ?? null)
}

export async function createTaxRate(input: TaxRateInput): Promise<TaxRate> {
  const { businessId, storeId } = requireSession()
  return respond(
    writeDb((db) => {
      const now = nowIso()
      const rate: TaxRate = { id: newId(), businessId, storeId, name: input.name.trim(), rate: input.rate, inclusive: input.inclusive ?? false, active: input.active ?? true, archived: false, createdAt: now, updatedAt: now }
      db.taxRates.push(rate)
      appendActivity(db, { action: 'CREATE', resourceType: 'Tax Rate', resourceId: rate.id, summary: `Added tax rate ${rate.name} (${rate.rate}%)` })
      return rate
    }),
  )
}

export async function updateTaxRate(id: ID, patch: Partial<TaxRateInput>): Promise<TaxRate> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const rate = find(db, id, businessId)
      Object.assign(rate, patch, { updatedAt: nowIso() })
      appendActivity(db, { action: 'UPDATE', resourceType: 'Tax Rate', resourceId: id, summary: `Updated tax rate ${rate.name}` })
      return rate
    }),
  )
}

async function setArchived(id: ID, archived: boolean): Promise<TaxRate> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const rate = find(db, id, businessId)
      rate.archived = archived
      rate.updatedAt = nowIso()
      appendActivity(db, { action: archived ? 'ARCHIVE' : 'RESTORE', resourceType: 'Tax Rate', resourceId: id, summary: `${archived ? 'Archived' : 'Restored'} tax rate ${rate.name}` })
      return rate
    }),
  )
}

export const archiveTaxRate = (id: ID) => setArchived(id, true)
export const restoreTaxRate = (id: ID) => setArchived(id, false)

export async function deleteTaxRate(id: ID): Promise<void> {
  const { businessId } = requireSession()
  writeDb((db) => {
    const rate = find(db, id, businessId)
    db.taxRates = db.taxRates.filter((t) => t.id !== id)
    appendActivity(db, { action: 'DELETE', resourceType: 'Tax Rate', resourceId: id, summary: `Deleted tax rate ${rate.name}` })
  })
  return respond(undefined)
}

/** Tax taken on completed sales in the selected store, grouped by rate. */
export async function getTaxCollected(range?: DateRange): Promise<TaxCollectedRow[]> {
  const { businessId, storeId } = requireSession()
  const rows = new Map<ID, TaxCollectedRow>()
  readDb()
    .sales.filter((s) => s.businessId === businessId && s.storeId === storeId && s.status === 'completed')
    .filter((s) => (range ? inRange(s.createdAt, range) : true))
    .forEach((sale) =>
      sale.taxLines.forEach((line) => {
        const row = rows.get(line.taxRateId) ?? { taxRateId: line.taxRateId, name: line.name, rate: line.rate, sales: 0, collected: 0 }
        row.sales += 1
        row.collected += line.amount
        rows.set(line.taxRateId, row)
      }),
    )
  return respond(Array.from(rows.values()))
}
