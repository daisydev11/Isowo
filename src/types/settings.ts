import type { ID, ISODate, PaymentMethod } from './common'
import type { StaffRole } from './people'

export interface StoreSettings {
  storeId: ID
  receiptFooter: string
  showLogoOnReceipt: boolean
  lowStockAlerts: boolean
  defaultReorderLevel: number
  loyaltyEnabled: boolean
  /** Added for Settings → Store details. Optional so older records still load. */
  receiptHeader?: string
  showTaxOnReceipt?: boolean
  /** Points a customer earns for each ₦1,000 spent. */
  loyaltyPointsPerThousand?: number
  payRules?: PayRules
  attendance: {
    enabled: boolean
    /** 24h HH:mm */
    openingTime: string
    lateAfterMinutes: number
    requireLocation: boolean
    /** 24h HH:mm. Optional: older records have no closing time. */
    closingTime?: string
    /** 0 (Sunday) to 6 (Saturday). */
    workDays?: number[]
  }
  creditReminders: {
    enabled: boolean
    daysBeforeDue: number
    repeatEveryDays: number
    channel: 'whatsapp' | 'sms' | 'email'
    /** 0 means no reminder after the due date. */
    daysAfterDue?: number
    /** Supports {customer}, {amount}, {dueDate} and {business}. */
    messageTemplate?: string
  }
  payments: {
    acceptedMethods: PaymentMethod[]
    bankName: string
    accountName: string
    accountNumber: string
    /** TODO(owner): confirm which payment providers Isowo will name here. */
    provider: string
    /** Accounts customers can transfer to. Supersedes the single bank fields above. */
    bankAccounts?: BankAccount[]
  }
}

export interface BankAccount {
  id: ID
  bankName: string
  accountName: string
  accountNumber: string
  isDefault: boolean
}

export interface PayRules {
  /** Day of the month salaries are paid, 1 to 28. */
  payDay: number
  commissionEnabled: boolean
  /** Deducted from pay for each late arrival, in naira. 0 turns it off. */
  latePenalty: number
}

/** A role the owner added on top of the four built-in ones. */
export interface CustomRole {
  id: ID
  name: string
  description?: string
  allowed: string[]
}

export interface CapitalAsset {
  id: ID
  name: string
  kind: 'capital' | 'asset'
  amount: number
  date: ISODate
  note?: string
}

export interface RolePermissions {
  role: StaffRole
  /** Sidebar/route ids this role may open. */
  allowed: string[]
}

export interface ShopListing {
  listed: boolean
  headline: string
  description: string
  category: string
  /** Free text, e.g. "Mon to Sat, 8am to 6pm". */
  openingHours?: string
}

export interface Settings {
  businessId: ID
  stores: Record<ID, StoreSettings>
  roles: RolePermissions[]
  customRoles?: CustomRole[]
  /** Fields new staff fill in when they join. */
  staffProfileFields: { key: string; label: string; required: boolean; enabled: boolean }[]
  shop: ShopListing
  capitalAssets: CapitalAsset[]
  sampleDataLoadedAt: ISODate | null
  updatedAt: ISODate
}

/** What Isowo tells one person about. Each person sets their own, per business. */
export interface NotificationPreferences {
  lowStock: boolean
  dailySummary: boolean
  creditDue: boolean
  staffActivity: boolean
  productNews: boolean
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  lowStock: true, dailySummary: true, creditDue: true, staffActivity: false, productNews: false,
}
