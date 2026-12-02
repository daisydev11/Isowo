import type { ID, PayrollSummary, Payslip } from '@/types'
import { dayKey } from '@/utils/date'
import type { PayslipInput } from '../local/payroll.service'
import { ctx } from './context'
import { db, rpc, run } from './core'
import { sendEmailQuietly } from './emails'
import { toPayslip } from './mappers'
import type { N, PayslipRow } from './rows'

export async function getMyPayrollSummary(): Promise<PayrollSummary> {
  const { businessId } = await ctx()
  const s = await rpc<{ period_start: string | null; estimated_take_home: N; commission_earned: N; transport_allowance: N; last_paid_at: string | null }>('get_my_payroll_summary', { p_business_id: businessId })
  const month = s.period_start ? new Date(`${s.period_start}T12:00:00`) : new Date()
  return {
    periodLabel: month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), estimatedTakeHome: Number(s.estimated_take_home),
    commissionEarned: Number(s.commission_earned), transportAllowance: Number(s.transport_allowance), lastPaidAt: s.last_paid_at,
  }
}

export async function listMyPayslips(options: { year?: number } = {}): Promise<Payslip[]> {
  const { businessId, staffId } = await ctx()
  if (!staffId) return []
  let query = db().from('payslips').select('*').eq('business_id', businessId).eq('staff_id', staffId).order('period_end', { ascending: false })
  if (options.year) query = query.gte('period_end', `${options.year}-01-01`).lte('period_end', `${options.year}-12-31`)
  return (await run<PayslipRow[]>(query)).map(toPayslip)
}

export async function listPayslips(options: { staffId?: ID } = {}): Promise<Payslip[]> {
  const { businessId } = await ctx()
  let query = db().from('payslips').select('*').eq('business_id', businessId).order('period_end', { ascending: false })
  if (options.staffId) query = query.eq('staff_id', options.staffId)
  return (await run<PayslipRow[]>(query)).map(toPayslip)
}

export async function getPayslip(id: ID): Promise<Payslip | null> {
  const { businessId } = await ctx()
  const row = await run<PayslipRow | null>(db().from('payslips').select('*').eq('business_id', businessId).eq('id', id).maybeSingle())
  return row ? toPayslip(row) : null
}

/** Net pay is worked out by the database. The staff member is emailed that the payslip is ready. */
export async function createPayslip(input: PayslipInput): Promise<Payslip> {
  const { businessId } = await ctx()
  let row = await run<PayslipRow>(db().from('payslips').insert({
    business_id: businessId, staff_id: input.staffId, period_start: dayKey(input.periodStart), period_end: dayKey(input.periodEnd), base_salary: input.baseSalary,
    commission: input.commission ?? 0, transport_allowance: input.transportAllowance ?? 0, deductions: input.deductions ?? 0,
  }).select('*').single())
  if (input.paid) row = await rpc<PayslipRow>('mark_payslip_paid', { p_payslip_id: row.id })
  sendEmailQuietly({ kind: 'payslip_ready', businessId, payslipId: row.id })
  return toPayslip(row)
}

export async function markPayslipPaid(id: ID): Promise<Payslip> {
  return toPayslip(await rpc<PayslipRow>('mark_payslip_paid', { p_payslip_id: id }))
}
