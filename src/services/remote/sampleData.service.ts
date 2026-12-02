import type { SampleDataResult } from '../local/sampleData.service'
import { ctx } from './context'
import { db, rpc, run } from './core'

export async function hasSampleData(): Promise<boolean> {
  const { businessId } = await ctx()
  const row = await run<{ sample_data_loaded_at: string | null } | null>(db().from('business_settings').select('sample_data_loaded_at').eq('business_id', businessId).maybeSingle())
  return Boolean(row?.sample_data_loaded_at)
}

/** Settings → "Load sample data". Owner only, once per business. Needs supabase/seed.sql to have been run. */
export async function loadSampleData(): Promise<SampleDataResult> {
  const { businessId, storeId } = await ctx()
  return rpc<SampleDataResult>('load_sample_data', { p_business_id: businessId, p_store_id: storeId })
}
