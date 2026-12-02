import type { DateRange, ID, TaxCollectedRow, TaxRate } from '@/types'
import type { TaxRateInput } from '../local/taxes.service'
import { ctx } from './context'
import { db, defined, rpc, run, runOne } from './core'
import { toTaxRate } from './mappers'
import type { N, TaxRateRow } from './rows'

export async function listTaxRates(options: { archived?: boolean } = {}): Promise<TaxRate[]> {
  const { businessId, storeId } = await ctx()
  let query = db().from('tax_rates').select('*').eq('business_id', businessId).eq('store_id', storeId).order('created_at')
  if (options.archived !== undefined) query = query.eq('archived', options.archived)
  return (await run<TaxRateRow[]>(query)).map(toTaxRate)
}

export async function getTaxRate(id: ID): Promise<TaxRate | null> {
  const { businessId } = await ctx()
  const row = await run<TaxRateRow | null>(db().from('tax_rates').select('*').eq('business_id', businessId).eq('id', id).maybeSingle())
  return row ? toTaxRate(row) : null
}

const columns = (input: Partial<TaxRateInput>) => defined({ name: input.name?.trim(), rate: input.rate, inclusive: input.inclusive, active: input.active })

export async function createTaxRate(input: TaxRateInput): Promise<TaxRate> {
  const { businessId, storeId } = await ctx()
  return toTaxRate(await run<TaxRateRow>(db().from('tax_rates').insert({ ...columns(input), business_id: businessId, store_id: storeId }).select('*').single()))
}

async function patch(id: ID, changes: Record<string, unknown>): Promise<TaxRate> {
  const { businessId } = await ctx()
  return toTaxRate(await runOne<TaxRateRow>(db().from('tax_rates').update(changes).eq('business_id', businessId).eq('id', id).select('*').maybeSingle(), 'Tax rate not found.'))
}

export const updateTaxRate = (id: ID, input: Partial<TaxRateInput>): Promise<TaxRate> => patch(id, columns(input))
export const archiveTaxRate = (id: ID): Promise<TaxRate> => patch(id, { archived: true })
export const restoreTaxRate = (id: ID): Promise<TaxRate> => patch(id, { archived: false })

export async function deleteTaxRate(id: ID): Promise<void> {
  const { businessId } = await ctx()
  await runOne<{ id: string }>(db().from('tax_rates').delete().eq('business_id', businessId).eq('id', id).select('id').maybeSingle(), 'Tax rate not found.')
}

export async function getTaxCollected(range?: DateRange): Promise<TaxCollectedRow[]> {
  const { businessId, storeId } = await ctx()
  const rows = await rpc<{ tax_rate_id: string | null; name: string; rate: N; sales: number; collected: N }[]>('get_tax_collected', { p_business_id: businessId, p_store_id: storeId, p_from: range?.from ?? null, p_to: range?.to ?? null })
  return rows.map((r) => ({ taxRateId: r.tax_rate_id ?? r.name, name: r.name, rate: Number(r.rate), sales: Number(r.sales), collected: Number(r.collected) })).sort((a, b) => b.collected - a.collected)
}
