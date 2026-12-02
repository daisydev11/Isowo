import type { Business, ID, Store } from '@/types'
import { ServiceError } from '../errors'
import type { BusinessPatch, StoreInput } from '../local/business.service'
import { ctx } from './context'
import { db, defined, patchValue, run, runOne } from './core'
import { saveFileField } from './files'
import { toStore } from './mappers'
import type { BusinessRow, StoreRow } from './rows'
import { fetchBusinesses } from './session'

export async function getBusiness(): Promise<Business> {
  const { businessId } = await ctx()
  const [business] = await fetchBusinesses([businessId])
  if (!business) throw new ServiceError('Business not found.', 'not_found')
  return business
}

export async function updateBusiness(patch: BusinessPatch): Promise<Business> {
  const { businessId } = await ctx()
  // The plan lives in `subscriptions`, which only the billing webhook may write.
  if (patch.plan !== undefined) throw new ServiceError('Plans cannot be changed here yet. Billing is not switched on.', 'unsupported')
  const changes: Record<string, unknown> = defined({
    name: patch.name?.trim(), email: patchValue(patch.email), phone: patchValue(patch.phone), address: patchValue(patch.address), setup: patch.setup, focus: patch.focus,
    business_type: 'businessType' in patch ? patchValue(patch.businessType ?? '') : undefined,
    operating_hours: 'operatingHours' in patch ? patch.operatingHours ?? null : undefined,
    show_all_tools: patch.showAllTools,
  })
  if ('logoUrl' in patch) {
    const current = await runOne<Pick<BusinessRow, 'logo_path'>>(db().from('businesses').select('logo_path').eq('id', businessId).maybeSingle(), 'Business not found.')
    changes.logo_path = await saveFileField('logos', businessId, 'logo', patch.logoUrl, current.logo_path)
  }
  if (Object.keys(changes).length > 0) {
    await runOne<{ id: string }>(db().from('businesses').update(changes).eq('id', businessId).select('id').maybeSingle(), 'You do not have permission to change the business details.')
  }
  return getBusiness()
}

export async function listStores(options: { includeArchived?: boolean } = {}): Promise<Store[]> {
  const { businessId } = await ctx()
  let query = db().from('stores').select('*').eq('business_id', businessId).order('created_at')
  if (!options.includeArchived) query = query.eq('archived', false)
  return (await run<StoreRow[]>(query)).map(toStore)
}

export async function getStore(id: ID): Promise<Store | null> {
  const { businessId } = await ctx()
  const row = await run<StoreRow | null>(db().from('stores').select('*').eq('business_id', businessId).eq('id', id).maybeSingle())
  return row ? toStore(row) : null
}

const storeCode = (text: string) => text.replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase()

export async function createStore(input: StoreInput): Promise<Store> {
  const { businessId } = await ctx()
  // Leave the code out when none was typed: the database then picks a free one.
  const code = input.code ? storeCode(input.code) : undefined
  const row = await run<StoreRow>(db().from('stores').insert(defined({ business_id: businessId, name: input.name.trim(), code: code || undefined, address: input.address || null, phone: input.phone || null })).select('*').single())
  return toStore(row)
}

async function patchStore(id: ID, changes: Record<string, unknown>): Promise<Store> {
  const { businessId } = await ctx()
  return toStore(await runOne<StoreRow>(db().from('stores').update(changes).eq('business_id', businessId).eq('id', id).select('*').maybeSingle(), 'Store not found.'))
}

export const updateStore = (id: ID, patch: Partial<StoreInput>): Promise<Store> =>
  patchStore(id, defined({ name: patch.name?.trim(), code: patch.code ? storeCode(patch.code) : undefined, address: patchValue(patch.address), phone: patchValue(patch.phone) }))

export async function archiveStore(id: ID): Promise<Store> {
  const { storeId } = await ctx()
  if (id === storeId) throw new ServiceError('Switch to another store before archiving this one.')
  return patchStore(id, { archived: true })
}

export const restoreStore = (id: ID): Promise<Store> => patchStore(id, { archived: false })
