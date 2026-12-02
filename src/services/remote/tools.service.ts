/** Purchase orders, quotes, bookings and stock transfers. */
import type { ID, ToolRecord, ToolRecordInput, ToolRecordKind, ToolRecordStatus } from '@/types'
import { ServiceError } from '../errors'
import { ctx } from './context'
import { db, defined, rpc, run, runOne } from './core'
import { toToolRecord } from './mappers'
import type { ToolRecordRow } from './rows'

const SELECT = '*, tool_record_lines(*)'
const INITIAL: Record<ToolRecordKind, ToolRecordStatus> = { 'purchase-order': 'ordered', quote: 'draft', booking: 'booked', 'stock-transfer': 'pending' }

function cleanLines(lines: ToolRecordInput['lines']) {
  const kept = lines.filter((l) => l.name.trim() && l.quantity > 0)
  if (kept.length === 0) throw new ServiceError('Add at least one line.')
  return kept.map((l, position) => ({ product_id: l.productId ?? null, variant_id: l.variantId ?? null, name: l.name.trim(), quantity: Math.trunc(l.quantity), unit_price: Math.max(0, l.unitPrice), position }))
}

/** The "party" is a supplier, a customer or the receiving store, depending on the kind of record. */
function partyColumns(kind: ToolRecordKind, partyId: ID | undefined) {
  const id = partyId ?? null
  return { partner_id: kind === 'purchase-order' ? id : null, customer_id: kind === 'quote' || kind === 'booking' ? id : null, dest_store_id: kind === 'stock-transfer' ? id : null }
}

async function fetchOne(id: ID): Promise<ToolRecord> {
  const { businessId } = await ctx()
  return toToolRecord(await runOne<ToolRecordRow>(db().from('tool_records').select(SELECT).eq('business_id', businessId).eq('id', id).maybeSingle(), 'Record not found.'))
}

/** Purchase orders, bookings and quotes belong to the selected store. Transfers show in the store they leave and the store they reach. */
export async function listToolRecords(kind: ToolRecordKind): Promise<ToolRecord[]> {
  const { businessId, storeId } = await ctx()
  let query = db().from('tool_records').select(SELECT).eq('business_id', businessId).eq('kind', kind).order('created_at', { ascending: false })
  query = kind === 'stock-transfer' ? query.or(`store_id.eq.${storeId},dest_store_id.eq.${storeId}`) : query.eq('store_id', storeId)
  return (await run<ToolRecordRow[]>(query)).map(toToolRecord)
}

export async function createToolRecord(input: ToolRecordInput): Promise<ToolRecord> {
  const { businessId, storeId } = await ctx()
  if (!input.partyName.trim()) throw new ServiceError('Choose who this is for.')
  const lines = cleanLines(input.lines)
  const record = await run<{ id: string }>(db().from('tool_records').insert({
    business_id: businessId, store_id: storeId, kind: input.kind, ...partyColumns(input.kind, input.partyId), party_name: input.partyName.trim(),
    status: input.status ?? INITIAL[input.kind], record_date: input.date, note: input.note?.trim() || null,
  }).select('id').single())
  try {
    await run(db().from('tool_record_lines').insert(lines.map((l) => ({ ...l, business_id: businessId, record_id: record.id }))))
  } catch (error) {
    // A record with no lines is of no use: take it back out.
    await db().from('tool_records').delete().eq('id', record.id)
    throw error
  }
  return fetchOne(record.id)
}

export async function updateToolRecord(id: ID, patch: Partial<Omit<ToolRecordInput, 'kind'>>): Promise<ToolRecord> {
  const { businessId } = await ctx()
  const current = await fetchOne(id)
  const changes = defined({
    party_name: patch.partyName?.trim(), record_date: patch.date || undefined, note: patch.note !== undefined ? patch.note.trim() || null : undefined,
    ...('partyId' in patch ? partyColumns(current.kind, patch.partyId) : {}),
  })
  if (Object.keys(changes).length > 0) await runOne<{ id: string }>(db().from('tool_records').update(changes).eq('id', id).select('id').maybeSingle(), 'Record not found.')
  if (patch.lines) {
    const lines = cleanLines(patch.lines)
    await run(db().from('tool_record_lines').delete().eq('record_id', id))
    await run(db().from('tool_record_lines').insert(lines.map((l) => ({ ...l, business_id: businessId, record_id: id }))))
  }
  return fetchOne(id)
}

export async function setToolRecordStatus(id: ID, status: ToolRecordStatus): Promise<ToolRecord> {
  await runOne<{ id: string }>(db().from('tool_records').update({ status }).eq('id', id).select('id').maybeSingle(), 'Record not found.')
  return fetchOne(id)
}

export async function deleteToolRecord(id: ID): Promise<void> {
  await runOne<{ id: string }>(db().from('tool_records').delete().eq('id', id).select('id').maybeSingle(), 'Record not found.')
}

/** Marks a purchase order as received and adds every catalogue line to stock, in one step. */
export const receivePurchaseOrder = async (id: ID): Promise<ToolRecord> => toToolRecord(await rpc<ToolRecordRow>('receive_purchase_order', { p_record_id: id }))

/** Takes each line out of the sending store and adds it to the receiving store. Refused if stock is short. */
export const completeStockTransfer = async (id: ID): Promise<ToolRecord> => toToolRecord(await rpc<ToolRecordRow>('complete_stock_transfer', { p_record_id: id }))
