import type { ID, ISODate } from './common'

export type ActivityAction =
  | 'AUTH_ATTEMPT'
  | 'LOGOUT'
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'ARCHIVE'
  | 'RESTORE'
  | 'SALE'
  | 'CASH_REGISTER_OPEN'
  | 'CASH_REGISTER_CLOSE'
  | 'CLOCK_IN'
  | 'CLOCK_OUT'
  | 'EXPORT'
  | 'IMPORT'

export type ActivityStatus = 'success' | 'failed'

export type ResourceType =
  | 'Session'
  | 'Business'
  | 'Store'
  | 'Staff'
  | 'Customer'
  | 'Partner'
  | 'Inventory'
  | 'Sale'
  | 'Promotion'
  | 'Expense'
  | 'Expense Category'
  | 'Tax Rate'
  | 'Payslip'
  | 'Attendance'
  | 'Settings'
  | 'Cash Register'
  | 'Sample Data'
  | 'Purchase Order'
  | 'Quote'
  | 'Booking'
  | 'Stock Transfer'

export interface ActivityLogEntry {
  id: ID
  businessId: ID
  userId: ID
  userName: string
  userEmail: string
  action: ActivityAction
  status: ActivityStatus
  resourceType: ResourceType
  resourceId?: ID
  /** One line for the Details view, e.g. "Added customer Ngozi Eze". */
  summary?: string
  details?: Record<string, string | number | boolean | null>
  createdAt: ISODate
}

export interface ActivityInput {
  action: ActivityAction
  resourceType: ResourceType
  resourceId?: ID
  status?: ActivityStatus
  summary?: string
  details?: Record<string, string | number | boolean | null>
}

export interface ActivitySummary {
  entries: number
  failed: number
  activeUsers: number
}
