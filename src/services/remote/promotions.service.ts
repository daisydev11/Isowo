import type { ID, Promotion } from '@/types'
import type { PromotionInput } from '../local/promotions.service'
import { ctx } from './context'
import { db, defined, patchValue, run, runOne } from './core'
import { toPromotion } from './mappers'
import type { PromotionRow } from './rows'

const isLive = (p: Promotion, now = Date.now()): boolean =>
  p.active && !p.archived && (!p.startsAt || new Date(p.startsAt).getTime() <= now) && (!p.endsAt || new Date(p.endsAt).getTime() >= now)

export async function listPromotions(options: { archived?: boolean; liveOnly?: boolean } = {}): Promise<Promotion[]> {
  const { businessId } = await ctx()
  let query = db().from('promotions').select('*').eq('business_id', businessId).order('created_at', { ascending: false })
  if (options.archived !== undefined) query = query.eq('archived', options.archived)
  const rows = (await run<PromotionRow[]>(query)).map(toPromotion)
  return options.liveOnly ? rows.filter((p) => isLive(p)) : rows
}

export async function getPromotion(id: ID): Promise<Promotion | null> {
  const { businessId } = await ctx()
  const row = await run<PromotionRow | null>(db().from('promotions').select('*').eq('business_id', businessId).eq('id', id).maybeSingle())
  return row ? toPromotion(row) : null
}

const columns = (input: Partial<PromotionInput>) => defined({
  name: input.name?.trim(), code: 'code' in input ? input.code?.trim().toUpperCase() || null : undefined, type: input.type, value: input.value,
  starts_at: patchValue(input.startsAt), ends_at: patchValue(input.endsAt), active: input.active,
})

export async function createPromotion(input: PromotionInput): Promise<Promotion> {
  const { businessId } = await ctx()
  return toPromotion(await run<PromotionRow>(db().from('promotions').insert({ ...columns(input), business_id: businessId }).select('*').single()))
}

async function patch(id: ID, changes: Record<string, unknown>): Promise<Promotion> {
  const { businessId } = await ctx()
  return toPromotion(await runOne<PromotionRow>(db().from('promotions').update(changes).eq('business_id', businessId).eq('id', id).select('*').maybeSingle(), 'Promotion not found.'))
}

export const updatePromotion = (id: ID, input: Partial<PromotionInput>): Promise<Promotion> => patch(id, columns(input))
export const archivePromotion = (id: ID): Promise<Promotion> => patch(id, { archived: true })
export const restorePromotion = (id: ID): Promise<Promotion> => patch(id, { archived: false })

export async function deletePromotion(id: ID): Promise<void> {
  const { businessId } = await ctx()
  await runOne<{ id: string }>(db().from('promotions').delete().eq('business_id', businessId).eq('id', id).select('id').maybeSingle(), 'Promotion not found.')
}
