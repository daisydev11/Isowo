import type { Customer, CustomerWithStats, ID } from '@/types'
import { newId } from '@/utils/id'
import { appendActivity } from './activity.service'
import { nextCounter, nowIso, readDb, respond, ServiceError, writeDb, type Database } from './db'
import { requireSession } from './session'

export interface CustomerInput {
  name: string
  phone?: string
  email?: string
  address?: string
  tag?: string
  notes?: string
}

export interface CustomersSummary {
  active: number
  archived: number
  newThisMonth: number
  avgSpend: number
  inactive30d: number
}

function withStats(db: Database, customer: Customer): CustomerWithStats {
  const sales = db.sales.filter((s) => s.customerId === customer.id && s.status === 'completed')
  const lastVisit = sales.reduce<string | null>((latest, s) => (!latest || s.createdAt > latest ? s.createdAt : latest), null)
  return {
    ...customer,
    totalSpend: sales.reduce((sum, s) => sum + s.total, 0),
    visits: sales.length,
    lastVisit,
    balanceOwed: sales.reduce((sum, s) => sum + s.balance, 0),
  }
}

function find(db: Database, id: ID, businessId: ID): Customer {
  const customer = db.customers.find((c) => c.id === id && c.businessId === businessId)
  if (!customer) throw new ServiceError('Customer not found.', 'not_found')
  return customer
}

export async function listCustomers(options: { archived?: boolean } = {}): Promise<CustomerWithStats[]> {
  const { businessId } = requireSession()
  const db = readDb()
  const rows = db.customers
    .filter((c) => c.businessId === businessId)
    .filter((c) => (options.archived === undefined ? true : c.archived === options.archived))
    .map((c) => withStats(db, c))
    // Walk-in first, then newest.
    .sort((a, b) => Number(b.isWalkIn) - Number(a.isWalkIn) || b.createdAt.localeCompare(a.createdAt))
  return respond(rows)
}

export async function getCustomer(id: ID): Promise<CustomerWithStats | null> {
  const { businessId } = requireSession()
  const db = readDb()
  const customer = db.customers.find((c) => c.id === id && c.businessId === businessId)
  return respond(customer ? withStats(db, customer) : null)
}

export async function getWalkInCustomer(): Promise<Customer> {
  const { businessId } = requireSession()
  const customer = readDb().customers.find((c) => c.businessId === businessId && c.isWalkIn)
  if (!customer) throw new ServiceError('Walk-in Customer is missing.', 'not_found')
  return respond(customer)
}

export async function getCustomersSummary(): Promise<CustomersSummary> {
  const { businessId } = requireSession()
  const db = readDb()
  const all = db.customers.filter((c) => c.businessId === businessId).map((c) => withStats(db, c))
  const active = all.filter((c) => !c.archived)
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()
  const cutoff = new Date(Date.now() - 30 * 86_400_000).toISOString()
  const spenders = active.filter((c) => c.visits > 0)
  return respond({
    active: active.length,
    archived: all.length - active.length,
    newThisMonth: active.filter((c) => !c.isWalkIn && c.createdAt >= monthStart).length,
    avgSpend: spenders.length ? spenders.reduce((sum, c) => sum + c.totalSpend, 0) / spenders.length : 0,
    inactive30d: active.filter((c) => !c.lastVisit || c.lastVisit < cutoff).length,
  })
}

/** Internal: also used by the sample data loader. */
export function insertCustomer(db: Database, businessId: ID, input: CustomerInput, createdAt = nowIso()): Customer {
  const number = nextCounter(db, `customer:${businessId}`)
  const customer: Customer = {
    id: newId(), businessId, code: `CUS-${String(number).padStart(4, '0')}`, name: input.name.trim(), phone: input.phone,
    email: input.email, address: input.address, tag: input.tag, notes: input.notes, isWalkIn: false, archived: false,
    createdAt, updatedAt: createdAt,
  }
  db.customers.push(customer)
  return customer
}

export async function createCustomer(input: CustomerInput): Promise<Customer> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const customer = insertCustomer(db, businessId, input)
      appendActivity(db, { action: 'CREATE', resourceType: 'Customer', resourceId: customer.id, summary: `Added customer ${customer.name}` })
      return customer
    }),
  )
}

export async function updateCustomer(id: ID, patch: Partial<CustomerInput>): Promise<Customer> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const customer = find(db, id, businessId)
      if (customer.isWalkIn && patch.name) throw new ServiceError('The Walk-in Customer cannot be renamed.')
      Object.assign(customer, patch, { updatedAt: nowIso() })
      appendActivity(db, { action: 'UPDATE', resourceType: 'Customer', resourceId: id, summary: `Updated customer ${customer.name}` })
      return customer
    }),
  )
}

async function setArchived(id: ID, archived: boolean): Promise<Customer> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const customer = find(db, id, businessId)
      if (customer.isWalkIn) throw new ServiceError('The Walk-in Customer is built in and stays active.')
      customer.archived = archived
      customer.updatedAt = nowIso()
      appendActivity(db, { action: archived ? 'ARCHIVE' : 'RESTORE', resourceType: 'Customer', resourceId: id, summary: `${archived ? 'Archived' : 'Restored'} customer ${customer.name}` })
      return customer
    }),
  )
}

export const archiveCustomer = (id: ID) => setArchived(id, true)
export const restoreCustomer = (id: ID) => setArchived(id, false)

export async function deleteCustomer(id: ID): Promise<void> {
  const { businessId } = requireSession()
  writeDb((db) => {
    const customer = find(db, id, businessId)
    if (customer.isWalkIn) throw new ServiceError('The Walk-in Customer is built in and cannot be deleted.')
    if (db.sales.some((s) => s.customerId === id)) throw new ServiceError('This customer has sales on record. Archive them instead.')
    db.customers = db.customers.filter((c) => c.id !== id)
    appendActivity(db, { action: 'DELETE', resourceType: 'Customer', resourceId: id, summary: `Deleted customer ${customer.name}` })
  })
  return respond(undefined)
}
