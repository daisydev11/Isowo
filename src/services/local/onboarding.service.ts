import type { ChecklistProgress, ChecklistStep, UnlockGroup, UnlockState } from '@/types'
import { appendActivity } from './activity.service'
import { nowIso, readDb, respond, writeDb, type Database } from './db'
import { requireSession } from './session'

function facts(db: Database) {
  const { businessId } = requireSession()
  return {
    business: db.businesses.find((b) => b.id === businessId),
    hasSale: db.sales.some((s) => s.businessId === businessId),
    hasCustomer: db.customers.some((c) => c.businessId === businessId && !c.isWalkIn),
    hasStaff: db.staff.filter((s) => s.businessId === businessId).length > 1,
    hasPartner: db.partners.some((p) => p.businessId === businessId),
    hasSecondStore: db.stores.filter((s) => s.businessId === businessId && !s.archived).length > 1,
  }
}

/** The dashboard "Get started" card. Steps tick themselves off from real data. */
export async function getChecklistProgress(): Promise<ChecklistProgress> {
  const f = facts(readDb())
  const steps: ChecklistStep[] = [
    { id: 'account', title: 'Create your account', description: 'Your business and first store are ready.', unlocksHint: '', href: '/app/dashboard', done: true },
    { id: 'first-sale', title: 'Record your first sale', description: 'Sales feed your dashboard, your profit figure and every report.', unlocksHint: 'Unlocks Profit & Loss, Payment Accounts and 3 more', href: '/app/new-sale', done: f.hasSale },
    { id: 'customer', title: 'Save a customer', description: 'Keep names and numbers so you can see who buys most and who owes you.', unlocksHint: 'Unlocks Quotes, Bookings and Credit Sales', href: '/app/customers', done: f.hasCustomer },
    { id: 'staff', title: 'Add a staff member', description: 'Give each person their own login so every sale carries a name.', unlocksHint: 'Unlocks Payroll, Leaderboard and Staff Performance', href: '/app/staff', done: f.hasStaff },
  ]
  const done = steps.filter((s) => s.done).length
  return respond({ steps, done, total: steps.length, current: steps.find((s) => !s.done) ?? null })
}

/** The "Unlock more" panel and the extra sidebar tools. */
export async function getUnlockState(): Promise<UnlockState> {
  const f = facts(readDb())
  const showAll = Boolean(f.business?.showAllTools)
  const groups: UnlockGroup[] = [
    {
      id: 'suppliers', unlocked: f.hasPartner, href: '/app/partners', actionLabel: 'Add a supplier or track an incoming delivery',
      explanation: 'Once a supplier is on file, or a delivery is on its way, Vendors and Purchase Orders join your menu.',
      tools: [{ id: 'vendors', name: 'Vendors', navGroup: 'stock' }, { id: 'purchase-orders', name: 'Purchase Orders', navGroup: 'stock' }],
    },
    {
      id: 'customers', unlocked: f.hasCustomer, href: '/app/customers', actionLabel: 'Save a customer',
      explanation: 'With one named customer saved you can book appointments, send quotes and sell on credit.',
      tools: [{ id: 'quotes', name: 'Quotes', navGroup: 'sales' }, { id: 'bookings', name: 'Bookings', navGroup: 'sales' }, { id: 'credit-sales', name: 'Credit Sales', navGroup: 'sales' }],
    },
    {
      id: 'sales', unlocked: f.hasSale, href: '/app/new-sale', actionLabel: 'Record your first sale',
      explanation: 'Reports need numbers. After your first sale, profit, balances and payment accounts have something to show.',
      tools: [{ id: 'profit-loss', name: 'Profit & Loss', navGroup: 'finance' }, { id: 'balance-sheet', name: 'Balance Sheet', navGroup: 'finance' }, { id: 'payment-accounts', name: 'Payment Accounts', navGroup: 'finance' }],
    },
    {
      id: 'staff', unlocked: f.hasStaff, href: '/app/staff', actionLabel: 'Add a staff member',
      explanation: 'Bring in a team member to run their pay, rank their sales and track how each person is doing.',
      tools: [{ id: 'payroll', name: 'Payroll', navGroup: 'business' }, { id: 'leaderboard', name: 'Leaderboard', navGroup: 'business' }, { id: 'staff-performance', name: 'Staff Performance', navGroup: 'business' }],
    },
    {
      id: 'stores', unlocked: f.hasSecondStore, href: '/app/settings/stores', actionLabel: 'Add a store',
      explanation: 'Open a second location and you can send stock from one store to the other.',
      tools: [{ id: 'stock-transfers', name: 'Stock Transfers', navGroup: 'stock' }],
    },
  ]
  const visible = groups.map((g) => ({ ...g, unlocked: g.unlocked || showAll }))
  return respond({
    groups: visible,
    lockedCount: visible.filter((g) => !g.unlocked).reduce((sum, g) => sum + g.tools.length, 0),
    unlockedTools: visible.filter((g) => g.unlocked).flatMap((g) => g.tools),
    showAll,
  })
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
