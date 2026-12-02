import type { ID, StaffMember } from '@/types'
import type { StaffInput, StaffSummary } from '../local/staff.service'
import { ctx } from './context'
import { db, defined, patchValue, rpc, run, runOne } from './core'
import { sendEmailQuietly } from './emails'
import { toStaff } from './mappers'
import type { StaffRow } from './rows'

export async function listStaff(options: { deactivated?: boolean } = {}): Promise<StaffMember[]> {
  const { businessId } = await ctx()
  let query = db().from('staff_members').select('*').eq('business_id', businessId).order('created_at')
  if (options.deactivated === true) query = query.eq('account_status', 'deactivated')
  if (options.deactivated === false) query = query.neq('account_status', 'deactivated')
  return (await run<StaffRow[]>(query)).map(toStaff)
}

export async function getStaff(id: ID): Promise<StaffMember | null> {
  const { businessId } = await ctx()
  const row = await run<StaffRow | null>(db().from('staff_members').select('*').eq('business_id', businessId).eq('id', id).maybeSingle())
  return row ? toStaff(row) : null
}

export async function getStaffSummary(): Promise<StaffSummary> {
  const { businessId } = await ctx()
  const s = await rpc<{ active: number; contract_pending: number; invite_pending: number; deactivated: number }>('get_staff_summary', { p_business_id: businessId })
  return { active: s.active, contractPending: s.contract_pending, invitePending: s.invite_pending, deactivated: s.deactivated }
}

const columns = (input: Partial<StaffInput>) => defined({
  full_name: input.fullName?.trim(), email: input.email?.trim().toLowerCase(), phone: patchValue(input.phone), role: input.role, store_id: input.storeId,
  monthly_salary: input.monthlySalary, commission_rate: input.commissionRate, transport_allowance: input.transportAllowance,
  start_date: patchValue(input.startDate), permissions: 'permissions' in input ? input.permissions ?? null : undefined,
})

/**
 * Adds the person as "invite pending" and emails them an invitation. They get
 * access only after signing up with that email, confirming it and accepting.
 */
export async function createStaff(input: StaffInput): Promise<StaffMember> {
  const { businessId, storeId } = await ctx()
  // Nobody can be made active from here: only accepting the invite does that.
  const status = input.accountStatus === 'contract_pending' ? 'contract_pending' : 'invite_pending'
  const row = await run<StaffRow>(db().from('staff_members').insert({ ...columns(input), business_id: businessId, store_id: input.storeId ?? storeId, account_status: status }).select('*').single())
  sendEmailQuietly({ kind: 'staff_invite', businessId, staffId: row.id })
  return toStaff(row)
}

async function patch(id: ID, changes: Record<string, unknown>): Promise<StaffMember> {
  const { businessId } = await ctx()
  return toStaff(await runOne<StaffRow>(db().from('staff_members').update(changes).eq('business_id', businessId).eq('id', id).select('*').maybeSingle(), 'Staff member not found.'))
}

export const updateStaff = (id: ID, input: Partial<StaffInput>): Promise<StaffMember> => patch(id, { ...columns(input), ...defined({ account_status: input.accountStatus }) })
export const deactivateStaff = (id: ID): Promise<StaffMember> => patch(id, { account_status: 'deactivated' })

/** Someone who never accepted goes back to "invite pending"; someone who had joined becomes active again. */
export async function reactivateStaff(id: ID): Promise<StaffMember> {
  const current = await getStaff(id)
  return patch(id, { account_status: current?.userId ? 'active' : 'invite_pending' })
}

export async function deleteStaff(id: ID): Promise<void> {
  const { businessId } = await ctx()
  await runOne<{ id: string }>(db().from('staff_members').delete().eq('business_id', businessId).eq('id', id).select('id').maybeSingle(), 'Staff member not found.')
}

/** Sends the invitation again. The server allows one a day per person. */
export async function resendStaffInvite(id: ID): Promise<void> {
  const { businessId } = await ctx()
  sendEmailQuietly({ kind: 'staff_invite', businessId, staffId: id })
}
