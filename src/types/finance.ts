import type { ID, ISODate, PaymentMethod } from './common'

export interface ExpenseCategory {
  id: ID
  businessId: ID
  name: string
  builtIn: boolean
  createdAt: ISODate
}

export interface Expense {
  id: ID
  businessId: ID
  storeId: ID
  description: string
  categoryId: ID
  amount: number
  paymentMethod: PaymentMethod
  /** The day the money was spent. */
  date: ISODate
  receiptName?: string
  /** Data URL of the uploaded receipt. */
  receiptUrl?: string
  note?: string
  createdById: ID
  createdAt: ISODate
  updatedAt: ISODate
}

export interface ExpenseWithCategory extends Expense {
  categoryName: string
}

export interface TaxRate {
  id: ID
  businessId: ID
  storeId: ID
  name: string
  /** Percentage, e.g. 7.5 */
  rate: number
  /** True when item prices already include this tax. */
  inclusive: boolean
  active: boolean
  archived: boolean
  createdAt: ISODate
  updatedAt: ISODate
}

export interface TaxCollectedRow {
  taxRateId: ID
  name: string
  rate: number
  sales: number
  collected: number
}

export type PayslipStatus = 'paid' | 'pending'

export interface Payslip {
  id: ID
  businessId: ID
  staffId: ID
  periodStart: ISODate
  periodEnd: ISODate
  baseSalary: number
  commission: number
  transportAllowance: number
  deductions: number
  netPay: number
  status: PayslipStatus
  paidAt?: ISODate
  createdAt: ISODate
}

export interface PayrollSummary {
  periodLabel: string
  estimatedTakeHome: number
  commissionEarned: number
  transportAllowance: number
  lastPaidAt: ISODate | null
}

export type AttendanceStatus = 'present' | 'late' | 'absent'

export interface AttendanceRecord {
  id: ID
  businessId: ID
  storeId: ID
  staffId: ID
  /** yyyy-mm-dd */
  date: string
  clockIn?: ISODate
  clockOut?: ISODate
  status: AttendanceStatus
  hoursWorked: number
  createdAt: ISODate
}

export interface AttendanceSummary {
  enabled: boolean
  today: AttendanceRecord | null
  hoursThisMonth: number
  lateArrivals: number
  absences: number
}
