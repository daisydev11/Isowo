import type { ActivityInput, ActivityLogEntry, ActivitySummary, ID } from '@/types'
import type { ActivityQuery } from '../local/activity.service'
import { ctx } from './context'
import { db, rpc, run } from './core'
import { toActivity } from './mappers'
import type { ActivityRow } from './rows'

/** The only entries a browser may write. Everything else is logged by the database as it happens. */
const CLIENT_ACTIONS = new Set(['AUTH_ATTEMPT', 'LOGOUT', 'EXPORT', 'IMPORT'])
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function recordActivity(input: ActivityInput): Promise<ActivityLogEntry | null> {
  if (!CLIENT_ACTIONS.has(input.action)) return null
  const { businessId } = await ctx()
  await rpc('record_activity', {
    p_business_id: businessId, p_action: input.action, p_resource_type: input.resourceType, p_resource_id: input.resourceId && UUID.test(input.resourceId) ? input.resourceId : null,
    p_summary: input.summary ?? null, p_details: input.details ?? null, p_status: input.status ?? 'success',
  })
  return null
}

/** Needs the Activity Log permission (the owner by default); others get an empty list. */
export async function listActivity(query: ActivityQuery = {}): Promise<ActivityLogEntry[]> {
  const { businessId } = await ctx()
  let q = db().from('activity_log').select('*').eq('business_id', businessId).order('created_at', { ascending: false })
  if (query.range) q = q.gte('created_at', query.range.from).lte('created_at', query.range.to)
  if (query.status) q = q.eq('status', query.status)
  if (query.action) q = q.eq('action', query.action)
  return (await run<ActivityRow[]>(q)).map(toActivity)
}

export async function getActivityEntry(id: ID): Promise<ActivityLogEntry | null> {
  const { businessId } = await ctx()
  const row = await run<ActivityRow | null>(db().from('activity_log').select('*').eq('business_id', businessId).eq('id', id).maybeSingle())
  return row ? toActivity(row) : null
}

export async function getActivitySummary(): Promise<ActivitySummary> {
  const { businessId } = await ctx()
  const s = await rpc<{ entries: number; failed: number; active_users: number }>('get_activity_summary', { p_business_id: businessId })
  return { entries: s.entries, failed: s.failed, activeUsers: s.active_users }
}
