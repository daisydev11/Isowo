import type { ID, StaffAccountStatus, StaffMember, StaffRole } from '@/types'
import { newId } from '@/utils/id'
import { appendActivity } from './activity.service'
import { nextCounter, nowIso, readDb, respond, ServiceError, writeDb, type Database } from './db'
import { requireSession } from './session'

export interface StaffInput {
  fullName: string
  email: string
  phone?: string
  role: Exclude<StaffRole, 'owner'>
  storeId?: ID
  monthlySalary?: number
  commissionRate?: number
  transportAllowance?: number
  accountStatus?: StaffAccountStatus
  startDate?: string
  permissions?: string[]
}

export interface StaffSummary {
  active: number
  contractPending: number
  invitePending: number
  deactivated: number
}

function find(db: Database, id: ID, businessId: ID): StaffMember {
  const member = db.staff.find((s) => s.id === id && s.businessId === businessId)
  if (!member) throw new ServiceError('Staff member not found.', 'not_found')
  return member
}

export async function listStaff(options: { deactivated?: boolean } = {}): Promise<StaffMember[]> {
  const { businessId } = requireSession()
  const rows = readDb().staff.filter((s) => s.businessId === businessId)
  if (options.deactivated === undefined) return respond(rows)
  return respond(rows.filter((s) => (s.accountStatus === 'deactivated') === options.deactivated))
}

export async function getStaff(id: ID): Promise<StaffMember | null> {
  const { businessId } = requireSession()
  return respond(readDb().staff.find((s) => s.id === id && s.businessId === businessId) ?? null)
}

export async function getStaffSummary(): Promise<StaffSummary> {
  const { businessId } = requireSession()
  const rows = readDb().staff.filter((s) => s.businessId === businessId)
  const count = (status: StaffAccountStatus) => rows.filter((s) => s.accountStatus === status).length
  return respond({ active: count('active'), contractPending: count('contract_pending'), invitePending: count('invite_pending'), deactivated: count('deactivated') })
}

/** Internal: also used by the sample data loader. */
export function insertStaff(db: Database, businessId: ID, defaultStoreId: ID, input: StaffInput): StaffMember {
  const storeId = input.storeId ?? defaultStoreId
  const store = db.stores.find((s) => s.id === storeId)
  const number = nextCounter(db, `staff:${storeId}`)
  const now = nowIso()
  const member: StaffMember = {
    id: newId(), businessId, storeId, staffCode: `${store?.code ?? 'MAIN'}-${String(number).padStart(3, '0')}`,
    fullName: input.fullName.trim(), email: input.email.trim().toLowerCase(), phone: input.phone, role: input.role,
    accountStatus: input.accountStatus ?? 'invite_pending', monthlySalary: input.monthlySalary ?? 0,
    commissionRate: input.commissionRate ?? 0, transportAllowance: input.transportAllowance ?? 0, startDate: input.startDate, permissions: input.permissions, createdAt: now, updatedAt: now,
  }
  db.staff.push(member)
  return member
}

export async function createStaff(input: StaffInput): Promise<StaffMember> {
  const { businessId, storeId } = requireSession()
  return respond(
    writeDb((db) => {
      const email = input.email.trim().toLowerCase()
      if (db.staff.some((s) => s.businessId === businessId && s.email === email)) throw new ServiceError('Someone on your team already uses that email.', 'conflict')
      const member = insertStaff(db, businessId, storeId, input)
      appendActivity(db, { action: 'CREATE', resourceType: 'Staff', resourceId: member.id, summary: `Added staff member ${member.fullName}` })
      return member
    }),
  )
}

export async function updateStaff(id: ID, patch: Partial<StaffInput>): Promise<StaffMember> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const member = find(db, id, businessId)
      if (member.role === 'owner' && patch.role) throw new ServiceError("The owner's role cannot be changed.")
      Object.assign(member, patch, { updatedAt: nowIso() })
      appendActivity(db, { action: 'UPDATE', resourceType: 'Staff', resourceId: id, summary: `Updated ${member.fullName}` })
      return member
    }),
  )
}

async function setStatus(id: ID, status: StaffAccountStatus, action: 'ARCHIVE' | 'RESTORE', verb: string): Promise<StaffMember> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const member = find(db, id, businessId)
      if (member.role === 'owner') throw new ServiceError('The owner cannot be deactivated.')
      member.accountStatus = status
      member.updatedAt = nowIso()
      appendActivity(db, { action, resourceType: 'Staff', resourceId: id, summary: `${verb} ${member.fullName}` })
      return member
    }),
  )
}

export const deactivateStaff = (id: ID) => setStatus(id, 'deactivated', 'ARCHIVE', 'Deactivated')
export const reactivateStaff = (id: ID) => setStatus(id, 'active', 'RESTORE', 'Reactivated')

export async function deleteStaff(id: ID): Promise<void> {
  const { businessId } = requireSession()
  writeDb((db) => {
    const member = find(db, id, businessId)
    if (member.role === 'owner') throw new ServiceError('The owner cannot be removed.')
    db.staff = db.staff.filter((s) => s.id !== id)
    appendActivity(db, { action: 'DELETE', resourceType: 'Staff', resourceId: id, summary: `Removed ${member.fullName}` })
  })
  return respond(undefined)
}

/** Invitations are emailed by the server, which this mode does not have. Nothing to do. */
export async function resendStaffInvite(_id: ID): Promise<void> {
  return respond(undefined, 0)
}
