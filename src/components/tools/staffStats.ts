import type { AttendanceRecord, Sale, StaffMember } from '@/types'

export interface StaffSalesRow {
  staff: StaffMember
  value: number
  count: number
  average: number
  points: number
  rank: number
}

/** Sales carry the biller's user id (or the staff id for imported history), so match either. */
export function billedBy(sale: Sale, staff: StaffMember): boolean {
  return sale.billedById === staff.id || (Boolean(staff.userId) && sale.billedById === staff.userId)
}

/** Ten points for each sale, plus one for every ₦1,000 sold. */
export function pointsFor(value: number, count: number): number {
  return count * 10 + Math.floor(value / 1000)
}

export function rankStaff(staff: StaffMember[], sales: Sale[]): StaffSalesRow[] {
  return staff
    .map((member) => {
      const mine = sales.filter((s) => billedBy(s, member))
      const value = mine.reduce((sum, s) => sum + s.total, 0)
      return { staff: member, value, count: mine.length, average: mine.length ? value / mine.length : 0, points: pointsFor(value, mine.length), rank: 0 }
    })
    .sort((a, b) => b.value - a.value || b.count - a.count || a.staff.fullName.localeCompare(b.staff.fullName))
    .map((row, index) => ({ ...row, rank: index + 1 }))
}

export function attendanceFor(records: AttendanceRecord[], staffId: string) {
  const mine = records.filter((r) => r.staffId === staffId)
  return {
    days: mine.filter((r) => r.status !== 'absent').length,
    late: mine.filter((r) => r.status === 'late').length,
    absent: mine.filter((r) => r.status === 'absent').length,
    hours: Math.round(mine.reduce((sum, r) => sum + r.hoursWorked, 0) * 10) / 10,
  }
}
