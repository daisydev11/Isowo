import type { ID, ISODate } from './common'

export type StaffRole = 'owner' | 'manager' | 'cashier' | 'staff'
export type StaffAccountStatus = 'active' | 'invite_pending' | 'contract_pending' | 'deactivated'

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  owner: 'Owner',
  manager: 'Manager',
  cashier: 'Cashier',
  staff: 'Staff',
}

export interface StaffMember {
  id: ID
  businessId: ID
  storeId: ID
  userId?: ID
  /** e.g. MAIN-001 */
  staffCode: string
  fullName: string
  email: string
  phone?: string
  role: StaffRole
  accountStatus: StaffAccountStatus
  monthlySalary: number
  /** Percentage of each sale they bill, 0 to 100. */
  commissionRate: number
  transportAllowance: number
  /** Day they started work (yyyy-mm-dd). */
  startDate?: string
  /** Page ids this person may open. Leave out to follow their role. */
  permissions?: string[]
  createdAt: ISODate
  updatedAt: ISODate
}

export interface Customer {
  id: ID
  businessId: ID
  /** e.g. CUS-0001, or WALK-IN for the built-in customer. */
  code: string
  name: string
  phone?: string
  email?: string
  address?: string
  tag?: string
  notes?: string
  /** The built-in Walk-in Customer. Cannot be archived or deleted. */
  isWalkIn: boolean
  archived: boolean
  createdAt: ISODate
  updatedAt: ISODate
}

/** Customer plus figures worked out from sales. */
export interface CustomerWithStats extends Customer {
  totalSpend: number
  visits: number
  lastVisit: ISODate | null
  balanceOwed: number
}

export type PartnerKind = 'supplier' | 'vendor'

export interface Partner {
  id: ID
  businessId: ID
  name: string
  kind: PartnerKind
  contactName?: string
  phone?: string
  email?: string
  address?: string
  notes?: string
  archived: boolean
  createdAt: ISODate
  updatedAt: ISODate
}
