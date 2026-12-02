import type { ID, PayrollSummary, Payslip, StaffMember } from '@/types'
import { formatMoney } from '@/utils/format'
import { newId } from '@/utils/id'
import { appendActivity } from './activity.service'
import { nowIso, readDb, respond, ServiceError, writeDb, type Database } from './db'
import { requireSession } from './session'

export interface PayslipInput {
  staffId: ID
  periodStart: string
  periodEnd: string
  baseSalary: number
  commission?: number
  transportAllowance?: number
  deductions?: number
  paid?: boolean
}

function me(db: Database): StaffMember | undefined {
  const { businessId, userId } = requireSession()
  return db.staff.find((s) => s.businessId === businessId && s.userId === userId)
}

/** Commission earned on sales this staff member billed since the start of the month. */
function commissionThisMonth(db: Database, staff: StaffMember): number {
  if (!staff.userId || staff.commissionRate <= 0) return 0
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()
  const billed = db.sales
    .filter((s) => s.businessId === staff.businessId && s.billedById === staff.userId && s.status === 'completed' && s.createdAt >= monthStart)
    .reduce((sum, s) => sum + s.total, 0)
  return Math.round(billed * staff.commissionRate) / 100
}

export async function getMyPayrollSummary(): Promise<PayrollSummary> {
  const db = readDb()
  const staff = me(db)
  const now = new Date()
  const periodLabel = now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  if (!staff) return respond({ periodLabel, estimatedTakeHome: 0, commissionEarned: 0, transportAllowance: 0, lastPaidAt: null })
  const commission = commissionThisMonth(db, staff)
  const lastPaid = db.payslips
    .filter((p) => p.staffId === staff.id && p.status === 'paid' && p.paidAt)
    .sort((a, b) => (b.paidAt ?? '').localeCompare(a.paidAt ?? ''))[0]
  return respond({
    periodLabel,
    estimatedTakeHome: staff.monthlySalary + commission + staff.transportAllowance,
    commissionEarned: commission,
    transportAllowance: staff.transportAllowance,
    lastPaidAt: lastPaid?.paidAt ?? null,
  })
}

export async function listMyPayslips(options: { year?: number } = {}): Promise<Payslip[]> {
  const db = readDb()
  const staff = me(db)
  if (!staff) return respond([])
  const rows = db.payslips
    .filter((p) => p.staffId === staff.id)
    .filter((p) => (options.year ? new Date(p.periodEnd).getFullYear() === options.year : true))
    .sort((a, b) => b.periodEnd.localeCompare(a.periodEnd))
  return respond(rows)
}

/** Every payslip in the business, for owners and managers. */
export async function listPayslips(options: { staffId?: ID } = {}): Promise<Payslip[]> {
  const { businessId } = requireSession()
  const rows = readDb()
    .payslips.filter((p) => p.businessId === businessId && (options.staffId ? p.staffId === options.staffId : true))
    .sort((a, b) => b.periodEnd.localeCompare(a.periodEnd))
  return respond(rows)
}

export async function getPayslip(id: ID): Promise<Payslip | null> {
  const { businessId } = requireSession()
  return respond(readDb().payslips.find((p) => p.id === id && p.businessId === businessId) ?? null)
}

/** Internal: also used by the sample data loader. */
export function insertPayslip(db: Database, businessId: ID, input: PayslipInput): Payslip {
  const commission = input.commission ?? 0
  const transportAllowance = input.transportAllowance ?? 0
  const deductions = input.deductions ?? 0
  const payslip: Payslip = {
    id: newId(), businessId, staffId: input.staffId, periodStart: input.periodStart, periodEnd: input.periodEnd,
    baseSalary: input.baseSalary, commission, transportAllowance, deductions,
    netPay: input.baseSalary + commission + transportAllowance - deductions,
    status: input.paid ? 'paid' : 'pending', paidAt: input.paid ? input.periodEnd : undefined, createdAt: nowIso(),
  }
  db.payslips.push(payslip)
  return payslip
}

export async function createPayslip(input: PayslipInput): Promise<Payslip> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const payslip = insertPayslip(db, businessId, input)
      appendActivity(db, { action: 'CREATE', resourceType: 'Payslip', resourceId: payslip.id, summary: `Created payslip for ${formatMoney(payslip.netPay)}` })
      return payslip
    }),
  )
}

export async function markPayslipPaid(id: ID): Promise<Payslip> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const payslip = db.payslips.find((p) => p.id === id && p.businessId === businessId)
      if (!payslip) throw new ServiceError('Payslip not found.', 'not_found')
      payslip.status = 'paid'
      payslip.paidAt = nowIso()
      appendActivity(db, { action: 'UPDATE', resourceType: 'Payslip', resourceId: id, summary: 'Marked payslip as paid' })
      return payslip
    }),
  )
}
