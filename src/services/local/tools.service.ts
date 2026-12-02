/**
 * One small store for the four record-keeping tools behind "Unlock more":
 * purchase orders, quotes, bookings and stock transfers. Every write logs activity.
 */
import type { ID, Product, ResourceType, ToolLine, ToolRecord, ToolRecordInput, ToolRecordKind, ToolRecordStatus } from '@/types'
import { newId } from '@/utils/id'
import { appendActivity } from './activity.service'
import { nextCounter, nowIso, readDb, respond, ServiceError, writeDb, type Database } from './db'
import { adjustStock } from './products.service'
import { requireSession } from './session'

const KIND_META: Record<ToolRecordKind, { prefix: string; resource: ResourceType; label: string; initial: ToolRecordStatus }> = {
  'purchase-order': { prefix: 'PO', resource: 'Purchase Order', label: 'purchase order', initial: 'ordered' },
  quote: { prefix: 'QT', resource: 'Quote', label: 'quote', initial: 'draft' },
  booking: { prefix: 'BK', resource: 'Booking', label: 'booking', initial: 'booked' },
  'stock-transfer': { prefix: 'TR', resource: 'Stock Transfer', label: 'stock transfer', initial: 'pending' },
}

function table(db: Database): ToolRecord[] {
  if (!db.toolRecords) db.toolRecords = []
  return db.toolRecords
}

function find(db: Database, id: ID, businessId: ID): ToolRecord {
  const record = table(db).find((r) => r.id === id && r.businessId === businessId)
  if (!record) throw new ServiceError('Record not found.', 'not_found')
  return record
}

function cleanLines(lines: ToolRecordInput['lines']): ToolLine[] {
  const kept = lines.filter((l) => l.name.trim() && l.quantity > 0)
  if (kept.length === 0) throw new ServiceError('Add at least one line.')
  return kept.map((l) => ({ id: newId(), productId: l.productId, variantId: l.variantId, name: l.name.trim(), quantity: l.quantity, unitPrice: Math.max(0, l.unitPrice) }))
}

const totalOf = (lines: ToolLine[]) => Math.round(lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0) * 100) / 100

/** Purchase orders, bookings and quotes belong to the selected store. Transfers show in the store they leave and the store they reach. */
export async function listToolRecords(kind: ToolRecordKind): Promise<ToolRecord[]> {
  const { businessId, storeId } = requireSession()
  const rows = (readDb().toolRecords ?? [])
    .filter((r) => r.businessId === businessId && r.kind === kind)
    .filter((r) => r.storeId === storeId || (kind === 'stock-transfer' && r.partyId === storeId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return respond(rows)
}

export async function createToolRecord(input: ToolRecordInput): Promise<ToolRecord> {
  const { businessId, storeId, userId } = requireSession()
  const meta = KIND_META[input.kind]
  return respond(
    writeDb((db) => {
      if (!input.partyName.trim()) throw new ServiceError('Choose who this is for.')
      const lines = cleanLines(input.lines)
      const record: ToolRecord = {
        id: newId(), businessId, storeId, kind: input.kind,
        number: `${meta.prefix}-${String(nextCounter(db, `tool:${businessId}:${input.kind}`)).padStart(4, '0')}`,
        partyId: input.partyId, partyName: input.partyName.trim(), lines, total: totalOf(lines),
        status: input.status ?? meta.initial, date: input.date, note: input.note?.trim() || undefined,
        createdById: userId, createdAt: nowIso(), updatedAt: nowIso(),
      }
      table(db).push(record)
      appendActivity(db, { action: 'CREATE', resourceType: meta.resource, resourceId: record.id, summary: `Created ${meta.label} ${record.number} for ${record.partyName}`, details: { total: record.total, lines: lines.length } })
      return record
    }),
  )
}

export async function updateToolRecord(id: ID, patch: Partial<Omit<ToolRecordInput, 'kind'>>): Promise<ToolRecord> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const record = find(db, id, businessId)
      if (patch.lines) {
        record.lines = cleanLines(patch.lines)
        record.total = totalOf(record.lines)
      }
      if (patch.partyName !== undefined) record.partyName = patch.partyName.trim()
      if ('partyId' in patch) record.partyId = patch.partyId
      if (patch.date) record.date = patch.date
      if (patch.note !== undefined) record.note = patch.note.trim() || undefined
      record.updatedAt = nowIso()
      appendActivity(db, { action: 'UPDATE', resourceType: KIND_META[record.kind].resource, resourceId: id, summary: `Updated ${KIND_META[record.kind].label} ${record.number}` })
      return record
    }),
  )
}

export async function setToolRecordStatus(id: ID, status: ToolRecordStatus): Promise<ToolRecord> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const record = find(db, id, businessId)
      record.status = status
      record.updatedAt = nowIso()
      appendActivity(db, { action: 'UPDATE', resourceType: KIND_META[record.kind].resource, resourceId: id, summary: `Marked ${KIND_META[record.kind].label} ${record.number} as ${status.replace('_', ' ')}` })
      return record
    }),
  )
}

export async function deleteToolRecord(id: ID): Promise<void> {
  const { businessId } = requireSession()
  writeDb((db) => {
    const record = find(db, id, businessId)
    db.toolRecords = table(db).filter((r) => r.id !== id)
    appendActivity(db, { action: 'DELETE', resourceType: KIND_META[record.kind].resource, resourceId: id, summary: `Deleted ${KIND_META[record.kind].label} ${record.number}` })
  })
  return respond(undefined)
}

/** Marks a purchase order as received and adds every catalogue line to stock. */
export async function receivePurchaseOrder(id: ID): Promise<ToolRecord> {
  const { businessId } = requireSession()
  const record = find(readDb(), id, businessId)
  if (record.kind !== 'purchase-order') throw new ServiceError('Only purchase orders can be received.')
  if (record.status === 'received') throw new ServiceError('This order has already been received.')
  if (record.status === 'cancelled') throw new ServiceError('This order was cancelled.')
  for (const line of record.lines) {
    if (line.productId) await adjustStock(line.productId, line.quantity, { variantId: line.variantId, reason: `Received ${record.number}` })
  }
  return setToolRecordStatus(id, 'received')
}

function stockOf(product: Product, variantId?: ID): number {
  return product.variants.length > 0 ? product.variants.find((v) => v.id === variantId)?.stock ?? 0 : product.quantity
}

function shift(product: Product, variantName: string | undefined, delta: number): void {
  const variant = variantName ? product.variants.find((v) => v.name === variantName) : undefined
  if (variant) variant.stock = Math.max(0, variant.stock + delta)
  else product.quantity = Math.max(0, product.quantity + delta)
  product.updatedAt = nowIso()
}

/**
 * Completes a transfer: takes each line out of the sending store and adds it to
 * the matching item in the receiving store, creating that item when it is new there.
 */
export async function completeStockTransfer(id: ID): Promise<ToolRecord> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const record = find(db, id, businessId)
      if (record.kind !== 'stock-transfer' || !record.partyId) throw new ServiceError('This is not a stock transfer.')
      if (record.status !== 'pending') throw new ServiceError('This transfer is already closed.')
      const moves = record.lines.map((line) => {
        const source = db.products.find((p) => p.id === line.productId && p.businessId === businessId)
        if (!source) throw new ServiceError(`${line.name} is no longer in your inventory.`, 'not_found')
        if (stockOf(source, line.variantId) < line.quantity) throw new ServiceError(`Not enough ${line.name} in stock to send ${line.quantity}.`)
        return { line, source, variantName: source.variants.find((v) => v.id === line.variantId)?.name }
      })
      for (const { line, source, variantName } of moves) {
        shift(source, variantName, -line.quantity)
        let target = db.products.find((p) => p.businessId === businessId && p.storeId === record.partyId && p.name.toLowerCase() === source.name.toLowerCase() && p.status !== 'archived')
        if (!target) {
          target = { ...source, id: newId(), storeId: record.partyId as ID, quantity: 0, variants: source.variants.map((v) => ({ ...v, id: newId(), stock: 0 })), createdAt: nowIso(), updatedAt: nowIso() }
          db.products.push(target)
        }
        if (variantName && !target.variants.some((v) => v.name === variantName)) {
          const from = source.variants.find((v) => v.name === variantName)
          if (from) target.variants.push({ ...from, id: newId(), stock: 0 })
        }
        shift(target, variantName, line.quantity)
      }
      record.status = 'completed'
      record.updatedAt = nowIso()
      appendActivity(db, { action: 'UPDATE', resourceType: 'Stock Transfer', resourceId: id, summary: `Completed transfer ${record.number} to ${record.partyName}`, details: { lines: record.lines.length } })
      return record
    }),
  )
}
