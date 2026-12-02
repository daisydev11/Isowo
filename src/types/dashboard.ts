import type { DateRange, ID, ISODate, PeriodKey } from './common'

export interface TrendPoint {
  /** yyyy-mm-dd */
  date: string
  label: string
  revenue: number
  transactions: number
}

export interface StockAlertItem {
  productId: ID
  variantId?: ID
  name: string
  reorderLevel: number
  left: number
  level: 'low' | 'out'
}

export interface TopItem {
  productId: ID
  name: string
  quantity: number
  revenue: number
}

export interface TopCustomer {
  customerId: ID
  name: string
  visits: number
  spend: number
}

export interface DashboardSummary {
  period: PeriodKey
  range: DateRange
  compareRange: DateRange | null
  netRevenue: number
  grossProfit: number
  transactions: number
  avgSale: number
  /** Same four figures for the comparison range; null when there is none. */
  previous: { netRevenue: number; grossProfit: number; transactions: number; avgSale: number } | null
  trend: TrendPoint[]
  revenueMix: { services: number; products: number; servicesPct: number; productsPct: number }
  businessSize: { customers: number; staff: number; catalogue: number; products: number; services: number }
  stockAlerts: { out: number; low: number; items: StockAlertItem[] }
  topItems: TopItem[]
  topCustomers: TopCustomer[]
}

export interface PersonalSummary {
  fullName: string
  openPeriodLabel: string | null
  lastPaidAt: ISODate | null
  points: number
  badges: string[]
  verified: boolean
}

export type ChecklistStepId = 'account' | 'first-sale' | 'customer' | 'staff'

export interface ChecklistStep {
  id: ChecklistStepId
  title: string
  description: string
  unlocksHint: string
  /** Route the Start button opens. */
  href: string
  done: boolean
}

export interface ChecklistProgress {
  steps: ChecklistStep[]
  done: number
  total: number
  current: ChecklistStep | null
}

export type UnlockGroupId = 'suppliers' | 'customers' | 'sales' | 'staff' | 'stores'

export interface UnlockTool {
  id: string
  name: string
  /** Which sidebar group the tool joins once unlocked. */
  navGroup: 'business' | 'stock' | 'sales' | 'finance'
}

export interface UnlockGroup {
  id: UnlockGroupId
  tools: UnlockTool[]
  explanation: string
  actionLabel: string
  href: string
  unlocked: boolean
}

export interface UnlockState {
  groups: UnlockGroup[]
  lockedCount: number
  unlockedTools: UnlockTool[]
  showAll: boolean
}
