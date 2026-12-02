import type { ChecklistProgress, UnlockState } from '@/types'
import { buildChecklist, buildUnlockState, type OnboardingFacts } from '../onboardingContent'
import { ctx } from './context'
import { db, rpc, runOne } from './core'

interface StateJson { show_all: boolean; checklist: Record<string, boolean>; unlocked: Record<string, boolean> }

/** The database answers yes or no; the titles and links stay in the app. */
async function facts(): Promise<OnboardingFacts> {
  const { businessId } = await ctx()
  const s = await rpc<StateJson>('get_onboarding_state', { p_business_id: businessId })
  return {
    showAll: Boolean(s.show_all), hasSale: Boolean(s.checklist['first-sale']), hasCustomer: Boolean(s.checklist.customer), hasStaff: Boolean(s.checklist.staff),
    // "unlocked" already includes show_all, which buildUnlockState applies again: harmless.
    hasPartner: Boolean(s.unlocked.suppliers), hasSecondStore: Boolean(s.unlocked.stores),
  }
}

export const getChecklistProgress = async (): Promise<ChecklistProgress> => buildChecklist(await facts())
export const getUnlockState = async (): Promise<UnlockState> => buildUnlockState(await facts())

/** "Show every tool now": puts all twelve tools in the menu straight away. */
export async function showEveryTool(): Promise<void> {
  const { businessId } = await ctx()
  await runOne<{ id: string }>(db().from('businesses').update({ show_all_tools: true }).eq('id', businessId).select('id').maybeSingle(), 'Only someone who can open Settings can switch every tool on.')
}
