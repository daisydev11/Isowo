import type { ID, Partner } from '@/types'
import type { PartnerInput } from '../local/partners.service'
import { ctx } from './context'
import { db, defined, patchValue, run, runOne } from './core'
import { toPartner } from './mappers'
import type { PartnerRow } from './rows'

export async function listPartners(options: { archived?: boolean } = {}): Promise<Partner[]> {
  const { businessId } = await ctx()
  let query = db().from('partners').select('*').eq('business_id', businessId).order('created_at', { ascending: false })
  if (options.archived !== undefined) query = query.eq('archived', options.archived)
  return (await run<PartnerRow[]>(query)).map(toPartner)
}

export async function getPartner(id: ID): Promise<Partner | null> {
  const { businessId } = await ctx()
  const row = await run<PartnerRow | null>(db().from('partners').select('*').eq('business_id', businessId).eq('id', id).maybeSingle())
  return row ? toPartner(row) : null
}

const columns = (input: Partial<PartnerInput>) => defined({
  name: input.name?.trim(), kind: input.kind, contact_name: patchValue(input.contactName), phone: patchValue(input.phone), email: patchValue(input.email), address: patchValue(input.address), notes: patchValue(input.notes),
})

export async function createPartner(input: PartnerInput): Promise<Partner> {
  const { businessId } = await ctx()
  return toPartner(await run<PartnerRow>(db().from('partners').insert({ ...columns(input), business_id: businessId }).select('*').single()))
}

async function patch(id: ID, changes: Record<string, unknown>): Promise<Partner> {
  const { businessId } = await ctx()
  return toPartner(await runOne<PartnerRow>(db().from('partners').update(changes).eq('business_id', businessId).eq('id', id).select('*').maybeSingle(), 'Partner not found.'))
}

export const updatePartner = (id: ID, input: Partial<PartnerInput>): Promise<Partner> => patch(id, columns(input))
export const archivePartner = (id: ID): Promise<Partner> => patch(id, { archived: true })
export const restorePartner = (id: ID): Promise<Partner> => patch(id, { archived: false })

export async function deletePartner(id: ID): Promise<void> {
  const { businessId } = await ctx()
  await runOne<{ id: string }>(db().from('partners').delete().eq('business_id', businessId).eq('id', id).select('id').maybeSingle(), 'Partner not found.')
}
