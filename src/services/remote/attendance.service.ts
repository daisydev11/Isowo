import type { AttendanceRecord, AttendanceSummary, ID } from '@/types'
import { ctx } from './context'
import { db, rpc, run } from './core'
import { toAttendance } from './mappers'
import type { AttendanceRow, N } from './rows'

export async function getMyAttendanceSummary(): Promise<AttendanceSummary> {
  const { businessId, storeId } = await ctx()
  const s = await rpc<{ enabled: boolean; today: AttendanceRow | null; hours_this_month: N; late_arrivals: number; absences: number }>('get_my_attendance_summary', { p_business_id: businessId, p_store_id: storeId })
  return { enabled: s.enabled, today: s.today ? toAttendance(s.today) : null, hoursThisMonth: Number(s.hours_this_month), lateArrivals: s.late_arrivals, absences: s.absences }
}

export async function listMyAttendance(): Promise<AttendanceRecord[]> {
  const { businessId, staffId } = await ctx()
  if (!staffId) return []
  return (await run<AttendanceRow[]>(db().from('attendance_records').select('*').eq('business_id', businessId).eq('staff_id', staffId).order('work_date', { ascending: false }))).map(toAttendance)
}

/** Everyone's records in the selected store, for people who manage staff. */
export async function listAttendance(options: { date?: string; staffId?: ID } = {}): Promise<AttendanceRecord[]> {
  const { businessId, storeId } = await ctx()
  let query = db().from('attendance_records').select('*').eq('business_id', businessId).eq('store_id', storeId).order('work_date', { ascending: false })
  if (options.date) query = query.eq('work_date', options.date)
  if (options.staffId) query = query.eq('staff_id', options.staffId)
  return (await run<AttendanceRow[]>(query)).map(toAttendance)
}

export async function clockIn(): Promise<AttendanceRecord> {
  const { businessId, storeId } = await ctx()
  return toAttendance(await rpc<AttendanceRow>('clock_in', { p_business_id: businessId, p_store_id: storeId }))
}

export async function clockOut(): Promise<AttendanceRecord> {
  const { businessId } = await ctx()
  return toAttendance(await rpc<AttendanceRow>('clock_out', { p_business_id: businessId }))
}
