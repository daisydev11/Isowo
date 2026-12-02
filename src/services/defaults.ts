import type { ID, Settings, StoreSettings } from '@/types'
import { nowIso } from './local/db'

// The trial is 14 days (confirmed by the owner).
// TODO(owner): decide what happens when it ends: a grace period, a lock or a move to the free plan. Placeholder: 7 days of grace.
export const TRIAL_DAYS = 14
export const GRACE_DAYS = 7

export const DEFAULT_EXPENSE_CATEGORIES = ['Rent', 'Salaries', 'Fuel and power', 'Supplies', 'Transport', 'Repairs', 'Other']

export function defaultStoreSettings(storeId: ID): StoreSettings {
  return {
    storeId,
    receiptFooter: 'Thank you for your purchase.',
    showLogoOnReceipt: true,
    lowStockAlerts: true,
    defaultReorderLevel: 5,
    loyaltyEnabled: false,
    attendance: { enabled: false, openingTime: '08:00', lateAfterMinutes: 15, requireLocation: false },
    creditReminders: { enabled: false, daysBeforeDue: 2, repeatEveryDays: 7, channel: 'whatsapp' },
    payments: {
      acceptedMethods: ['cash', 'transfer', 'card', 'pos', 'credit'],
      bankName: '',
      accountName: '',
      accountNumber: '',
      // TODO(owner): confirm the payment providers named in Settings → Payments.
      provider: 'Provider to be confirmed',
    },
  }
}

export function defaultSettings(businessId: ID, storeId: ID): Settings {
  return {
    businessId,
    stores: { [storeId]: defaultStoreSettings(storeId) },
    roles: [
      { role: 'owner', allowed: ['*'] },
      { role: 'manager', allowed: ['dashboard', 'customers', 'staff', 'partners', 'inventory', 'new-sale', 'transactions', 'promotions', 'expenses', 'taxes', 'my-payroll', 'my-attendance'] },
      { role: 'cashier', allowed: ['dashboard', 'customers', 'new-sale', 'transactions', 'my-payroll', 'my-attendance'] },
      { role: 'staff', allowed: ['dashboard', 'new-sale', 'my-payroll', 'my-attendance'] },
    ],
    staffProfileFields: [
      { key: 'phone', label: 'Phone number', required: true, enabled: true },
      { key: 'address', label: 'Home address', required: false, enabled: true },
      { key: 'nextOfKin', label: 'Next of kin', required: false, enabled: true },
      { key: 'bank', label: 'Bank details for salary', required: false, enabled: true },
      { key: 'idDocument', label: 'Government ID', required: false, enabled: false },
    ],
    shop: { listed: false, headline: '', description: '', category: '' },
    capitalAssets: [],
    sampleDataLoadedAt: null,
    updatedAt: nowIso(),
  }
}
