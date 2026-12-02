/** Sale drafts and cash-register shifts. In this mode both are kept on the device, per business and store. */
import type { ID, RegisterShift, SaleDraft, SaleDraftInput } from '@/types'
import { newId } from '@/utils/id'
import { readJson, writeJson } from '@/utils/storage'
import { formatMoney } from '@/utils/format'
import { appendActivity } from './activity.service'
import { nowIso, readDb, respond, ServiceError, writeDb } from './db'
import { requireSession } from './session'

const draftsKey = () => { const s = requireSession(); return `isowo.saleDrafts.${s.businessId}.${s.storeId}` }
const shiftsKey = () => { const s = requireSession(); return `isowo.registerShifts.${s.businessId}.${s.storeId}` }

export async function listSaleDrafts(): Promise<SaleDraft[]> {
  return respond(readJson<SaleDraft[]>(draftsKey(), []), 0)
}

export async function saveSaleDraft(input: SaleDraftInput): Promise<SaleDraft> {
  const key = draftsKey()
  const draft: SaleDraft = { ...input, id: newId(), savedAt: nowIso() }
  writeJson(key, [draft, ...readJson<SaleDraft[]>(key, [])])
  return respond(draft, 0)
}

export async function deleteSaleDraft(id: ID): Promise<void> {
  const key = draftsKey()
  writeJson(key, readJson<SaleDraft[]>(key, []).filter((d) => d.id !== id))
  return respond(undefined, 0)
}

export async function listRegisterShifts(): Promise<RegisterShift[]> {
  return respond(readJson<RegisterShift[]>(shiftsKey(), []), 0)
}

function varianceText(variance: number): string {
  if (variance === 0) return 'Balanced'
  return `${formatMoney(Math.abs(variance))} ${variance > 0 ? 'over' : 'short'}`
}

export async function openRegisterShift(openingCash: number): Promise<RegisterShift> {
  const { userId, storeId } = requireSession()
  const key = shiftsKey()
  const shifts = readJson<RegisterShift[]>(key, [])
  if (shifts.some((s) => !s.closedAt)) throw new ServiceError('A shift is already open in this store.', 'conflict')
  if (!(openingCash >= 0)) throw new ServiceError('Enter the cash in the drawer, in figures.', 'invalid')
  const db = readDb()
  const store = db.stores.find((s) => s.id === storeId)
  const shift: RegisterShift = { id: newId(), openedAt: nowIso(), openedBy: db.users.find((u) => u.id === userId)?.fullName ?? 'Unknown', openingCash }
  writeJson(key, [shift, ...shifts])
  writeDb((d) => appendActivity(d, { action: 'CASH_REGISTER_OPEN', resourceType: 'Cash Register', resourceId: shift.id, summary: `Opened register shift at ${store?.name ?? 'the store'} with ${formatMoney(openingCash)}`, details: { openingCash, store: store?.name ?? '' } }))
  return respond(shift)
}

/** Expected cash is the opening float plus cash taken, since the shift opened, on sales that still stand. */
export async function closeRegisterShift(id: ID, closingCash: number): Promise<RegisterShift> {
  const { businessId, storeId, userId } = requireSession()
  const key = shiftsKey()
  const shifts = readJson<RegisterShift[]>(key, [])
  const current = shifts.find((s) => s.id === id)
  if (!current) throw new ServiceError('Shift not found.', 'not_found')
  if (current.closedAt) throw new ServiceError('This shift is already closed.', 'conflict')
  if (!(closingCash >= 0)) throw new ServiceError('Enter the cash you counted, in figures.', 'invalid')
  const db = readDb()
  const cashSales = db.sales
    .filter((s) => s.businessId === businessId && s.storeId === storeId && s.status === 'completed')
    .flatMap((s) => s.payments)
    .filter((p) => p.method === 'cash' && p.paidAt >= current.openedAt)
    .reduce((sum, p) => sum + p.amount, 0)
  const expectedCash = current.openingCash + cashSales
  const variance = Math.round((closingCash - expectedCash) * 100) / 100
  const closed: RegisterShift = { ...current, closedAt: nowIso(), closedBy: db.users.find((u) => u.id === userId)?.fullName ?? 'Unknown', closingCash, expectedCash, variance }
  writeJson(key, shifts.map((s) => (s.id === id ? closed : s)))
  const store = db.stores.find((s) => s.id === storeId)
  writeDb((d) => appendActivity(d, { action: 'CASH_REGISTER_CLOSE', resourceType: 'Cash Register', resourceId: id, summary: `Closed register shift at ${store?.name ?? 'the store'}: ${varianceText(variance)}`, details: { openingCash: current.openingCash, cashSales, expectedCash, closingCash, variance } }))
  return respond(closed)
}

/** Receipts are emailed by the server, which this mode does not have. */
export async function emailReceipt(_saleId: ID): Promise<{ sent: boolean }> {
  throw new ServiceError('Emailing receipts needs the online version of Isowo.', 'unsupported')
}
