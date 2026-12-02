import type { ChecklistProgress, UnlockState } from '@/types'
import { buildChecklist, buildUnlockState, type OnboardingFacts } from '../onboardingContent'
import { appendActivity } from './activity.service'
import { nowIso, readDb, respond, writeDb, type Database } from './db'
import { requireSession } from './session'

function facts(db: Database): OnboardingFacts {
  const { businessId } = requireSession()
  return {
    showAll: Boolean(db.businesses.find((b) => b.id === businessId)?.showAllTools),
    hasSale: db.sales.some((s) => s.businessId === businessId),
    hasCustomer: db.customers.some((c) => c.businessId === businessId && !c.isWalkIn),
    hasStaff: db.staff.filter((s) => s.businessId === businessId).length > 1,
    hasPartner: db.partners.some((p) => p.businessId === businessId),
    hasSecondStore: db.stores.filter((s) => s.businessId === businessId && !s.archived).length > 1,
  }
}

/** The dashboard "Get started" card. Steps tick themselves off from real data. */
export async function getChecklistProgress(): Promise<ChecklistProgress> {
  return respond(buildChecklist(facts(readDb())))
}

/** The "Unlock more" panel and the extra sidebar tools. */
export async function getUnlockState(): Promise<UnlockState> {
  return respond(buildUnlockState(facts(readDb())))
}

/** "Show every tool now": puts all twelve tools in the menu straight away. */
export async function showEveryTool(): Promise<void> {
  const { businessId } = requireSession()
  writeDb((db) => {
    const business = db.businesses.find((b) => b.id === businessId)
    if (!business) return
    business.showAllTools = true
    business.updatedAt = nowIso()
    appendActivity(db, { action: 'UPDATE', resourceType: 'Settings', resourceId: businessId, summary: 'Turned on every tool' })
  })
  return respond(undefined)
}
