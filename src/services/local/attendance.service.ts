import type { AttendanceRecord, AttendanceSummary, ID, StaffMember } from '@/types'
import { dayKey } from '@/utils/date'
import { newId } from '@/utils/id'
import { appendActivity } from './activity.service'
import { nowIso, readDb, respond, ServiceError, writeDb, type Database } from './db'
import { requireSession } from './session'

function me(db: Database): StaffMember | undefined {
  const { businessId, userId } = requireSession()
  return db.staff.find((s) => s.businessId === businessId && s.userId === userId)
}

function attendanceSettings(db: Database) {
  const { businessId, storeId } = requireSession()
  return db.settings.find((s) => s.businessId === businessId)?.stores[storeId]?.attendance
}

export async function getMyAttendanceSummary(): Promise<AttendanceSummary> {
  const db = readDb()
  const staff = me(db)
  const enabled = Boolean(attendanceSettings(db)?.enabled)
  if (!staff) return respond({ enabled, today: null, hoursThisMonth: 0, lateArrivals: 0, absences: 0 })
  const month = dayKey(new Date()).slice(0, 7)
  const mine = db.attendance.filter((a) => a.staffId === staff.id)
  const thisMonth = mine.filter((a) => a.date.startsWith(month))
  return respond({
    enabled,
    today: mine.find((a) => a.date === dayKey(new Date())) ?? null,
    hoursThisMonth: Math.round(thisMonth.reduce((sum, a) => sum + a.hoursWorked, 0) * 10) / 10,
    lateArrivals: thisMonth.filter((a) => a.status === 'late').length,
    absences: thisMonth.filter((a) => a.status === 'absent').length,
  })
}

export async function listMyAttendance(): Promise<AttendanceRecord[]> {
  const db = readDb()
  const staff = me(db)
  if (!staff) return respond([])
  return respond(db.attendance.filter((a) => a.staffId === staff.id).sort((a, b) => b.date.localeCompare(a.date)))
}

/** Every record in the selected store, for the Staff → Attendance view. */
export async function listAttendance(options: { date?: string; staffId?: ID } = {}): Promise<AttendanceRecord[]> {
  const { businessId, storeId } = requireSession()
  const rows = readDb()
    .attendance.filter((a) => a.businessId === businessId && a.storeId === storeId)
    .filter((a) => (options.date ? a.date === options.date : true))
    .filter((a) => (options.staffId ? a.staffId === options.staffId : true))
    .sort((a, b) => b.date.localeCompare(a.date))
  return respond(rows)
}

export async function clockIn(): Promise<AttendanceRecord> {
  const { businessId, storeId } = requireSession()
  return respond(
    writeDb((db) => {
      const staff = me(db)
      const settings = attendanceSettings(db)
      if (!staff) throw new ServiceError('Your staff profile is missing.')
      if (!settings?.enabled) throw new ServiceError('This store does not track attendance.')
      const today = dayKey(new Date())
      if (db.attendance.some((a) => a.staffId === staff.id && a.date === today)) throw new ServiceError('You have already clocked in today.')
      const now = new Date()
      const [h, m] = settings.openingTime.split(':').map(Number)
      const lateAt = new Date(now)
      lateAt.setHours(h, m + settings.lateAfterMinutes, 0, 0)
      const record: AttendanceRecord = {
        id: newId(), businessId, storeId, staffId: staff.id, date: today, clockIn: now.toISOString(),
        status: now > lateAt ? 'late' : 'present', hoursWorked: 0, createdAt: nowIso(),
      }
      db.attendance.push(record)
      appendActivity(db, { action: 'CLOCK_IN', resourceType: 'Attendance', resourceId: record.id, summary: `Clocked in${record.status === 'late' ? ' (late)' : ''}` })
      return record
    }),
  )
}

export async function clockOut(): Promise<AttendanceRecord> {
  return respond(
    writeDb((db) => {
      const staff = me(db)
      const record = staff ? db.attendance.find((a) => a.staffId === staff.id && a.date === dayKey(new Date())) : undefined
      if (!record || !record.clockIn) throw new ServiceError('Clock in first.')
      if (record.clockOut) throw new ServiceError('You have already clocked out today.')
      const now = new Date()
      record.clockOut = now.toISOString()
      record.hoursWorked = Math.round(((now.getTime() - new Date(record.clockIn).getTime()) / 3_600_000) * 100) / 100
      appendActivity(db, { action: 'CLOCK_OUT', resourceType: 'Attendance', resourceId: record.id, summary: `Clocked out after ${record.hoursWorked} hours` })
      return record
    }),
  )
}
