import type { ActivityInput, ActivityLogEntry, ActivitySummary, DateRange, ID } from '@/types'
import { inRange } from '@/utils/date'
import { newId } from '@/utils/id'
import { nowIso, readDb, respond, writeDb, type Database } from './db'
import { getSession, requireSession } from './session'

interface Actor {
  businessId: ID
  userId: ID
  userName: string
  userEmail: string
}

/** Appends an entry inside an open `writeDb` call. Used by every other service. */
export function appendActivity(db: Database, input: ActivityInput, actor?: Actor): ActivityLogEntry | null {
  let who = actor
  if (!who) {
    const session = getSession()
    const user = session ? db.users.find((u) => u.id === session.userId) : undefined
    if (!session || !user) return null
    who = { businessId: session.businessId, userId: user.id, userName: user.fullName, userEmail: user.email }
  }
  const entry: ActivityLogEntry = {
    id: newId(),
    businessId: who.businessId,
    userId: who.userId,
    userName: who.userName,
    userEmail: who.userEmail,
    action: input.action,
    status: input.status ?? 'success',
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    summary: input.summary,
    details: input.details,
    createdAt: nowIso(),
  }
  db.activity.push(entry)
  return entry
}

/** For UI-only events that no other service call covers (exports, register shifts). */
export async function recordActivity(input: ActivityInput): Promise<ActivityLogEntry | null> {
  return respond(writeDb((db) => appendActivity(db, input)), 0)
}

export interface ActivityQuery {
  range?: DateRange
  status?: ActivityLogEntry['status']
  action?: ActivityLogEntry['action']
}

export async function listActivity(query: ActivityQuery = {}): Promise<ActivityLogEntry[]> {
  const { businessId } = requireSession()
  const rows = readDb()
    .activity.filter((a) => a.businessId === businessId)
    .filter((a) => (query.range ? inRange(a.createdAt, query.range) : true))
    .filter((a) => (query.status ? a.status === query.status : true))
    .filter((a) => (query.action ? a.action === query.action : true))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return respond(rows)
}

export async function getActivityEntry(id: ID): Promise<ActivityLogEntry | null> {
  const { businessId } = requireSession()
  return respond(readDb().activity.find((a) => a.id === id && a.businessId === businessId) ?? null)
}

export async function getActivitySummary(): Promise<ActivitySummary> {
  const { businessId } = requireSession()
  const rows = readDb().activity.filter((a) => a.businessId === businessId)
  return respond({
    entries: rows.length,
    failed: rows.filter((a) => a.status === 'failed').length,
    activeUsers: new Set(rows.map((a) => a.userId)).size,
  })
}
