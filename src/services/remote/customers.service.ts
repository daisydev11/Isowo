import type { Customer, CustomerWithStats, ID } from '@/types'
import { ServiceError } from '../errors'
import type { CustomerInput, CustomersSummary } from '../local/customers.service'
import { ctx } from './context'
import { db, defined, patchValue, rpc, run, runOne } from './core'
import { toCustomer, toCustomerWithStats } from './mappers'
import type { CustomerRow } from './rows'

export async function listCustomers(options: { archived?: boolean } = {}): Promise<CustomerWithStats[]> {
  const { businessId } = await ctx()
  // Walk-in first, then newest.
  let query = db().from('customers_with_stats').select('*').eq('business_id', businessId).order('is_walk_in', { ascending: false }).order('created_at', { ascending: false })
  if (options.archived !== undefined) query = query.eq('archived', options.archived)
  return (await run<CustomerRow[]>(query)).map(toCustomerWithStats)
}

export async function getCustomer(id: ID): Promise<CustomerWithStats | null> {
  const { businessId } = await ctx()
  const row = await run<CustomerRow | null>(db().from('customers_with_stats').select('*').eq('business_id', businessId).eq('id', id).maybeSingle())
  return row ? toCustomerWithStats(row) : null
}

export async function getWalkInCustomer(): Promise<Customer> {
  const { businessId } = await ctx()
  const row = await run<CustomerRow | null>(db().from('customers').select('*').eq('business_id', businessId).eq('is_walk_in', true).maybeSingle())
  if (!row) throw new ServiceError('Walk-in Customer is missing.', 'not_found')
  return toCustomer(row)
}

export async function getCustomersSummary(): Promise<CustomersSummary> {
  const { businessId } = await ctx()
  const s = await rpc<{ active: number; archived: number; new_this_month: number; avg_spend: number; inactive_30d: number }>('get_customers_summary', { p_business_id: businessId })
  return { active: s.active, archived: s.archived, newThisMonth: s.new_this_month, avgSpend: Number(s.avg_spend), inactive30d: s.inactive_30d }
}

const columns = (input: Partial<CustomerInput>) => defined({
  name: input.name?.trim(), phone: patchValue(input.phone), email: patchValue(input.email?.trim().toLowerCase()), address: patchValue(input.address), tag: patchValue(input.tag), notes: patchValue(input.notes),
})

export async function createCustomer(input: CustomerInput): Promise<Customer> {
  const { businessId } = await ctx()
  return toCustomer(await run<CustomerRow>(db().from('customers').insert({ ...columns(input), business_id: businessId }).select('*').single()))
}

async function patch(id: ID, changes: Record<string, unknown>): Promise<Customer> {
  const { businessId } = await ctx()
  return toCustomer(await runOne<CustomerRow>(db().from('customers').update(changes).eq('business_id', businessId).eq('id', id).select('*').maybeSingle(), 'Customer not found.'))
}

export const updateCustomer = (id: ID, input: Partial<CustomerInput>): Promise<Customer> => patch(id, columns(input))
export const archiveCustomer = (id: ID): Promise<Customer> => patch(id, { archived: true })
export const restoreCustomer = (id: ID): Promise<Customer> => patch(id, { archived: false })

export async function deleteCustomer(id: ID): Promise<void> {
  const { businessId } = await ctx()
  await runOne<{ id: string }>(db().from('customers').delete().eq('business_id', businessId).eq('id', id).select('id').maybeSingle(), 'Customer not found.')
}
