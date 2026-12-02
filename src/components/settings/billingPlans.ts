import type { PlanId } from '@/types'

// TODO(owner): confirm plan prices, yearly prices and limits. Every price below is a placeholder.
export const PRICE_TO_CONFIRM = 'Price to be confirmed'

export interface BillingPlan {
  id: PlanId
  name: string
  audience: string
  /** TODO(owner): replace with the confirmed monthly price. */
  price: string
  features: string[]
}

export const BILLING_PLANS: BillingPlan[] = [
  { id: 'free', name: 'Free', audience: 'For moving off pen and paper', price: '₦0', features: ['One store', 'Customers and items (limits to be confirmed)', 'Sales and receipts'] },
  { id: 'solo', name: 'Solo', audience: 'For a business of one', price: PRICE_TO_CONFIRM, features: ['Everything in Free', 'Credit sales', 'Stock audit', 'Financial reports', 'Product variants'] },
  { id: 'staff', name: 'With Staff', audience: 'For a business with a team', price: PRICE_TO_CONFIRM, features: ['Everything in Solo', 'Staff seats (number to be confirmed)', 'Purchase orders', 'Promotions', 'Attendance and payroll'] },
  { id: 'multi', name: 'Multi-Store', audience: 'For a business with several branches', price: PRICE_TO_CONFIRM, features: ['Everything in With Staff', 'Extra stores (number to be confirmed)', 'Stock transfers', 'Staff performance tracking'] },
]

export const planName = (id: PlanId) => BILLING_PLANS.find((plan) => plan.id === id)?.name ?? 'Free'
