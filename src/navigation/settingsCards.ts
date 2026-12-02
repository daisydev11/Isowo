import {
  BookOpen, Building2, Clock, Compass, CreditCard, FileSpreadsheet, Landmark, Percent, ReceiptText, ShieldCheck, ShoppingBag, Store, Tag, Users, Wallet,
  type LucideIcon,
} from 'lucide-react'
import { paths } from './paths'

export interface SettingsCard {
  title: string
  description: string
  to: string
  icon: LucideIcon
}

/** Settings → Business Settings: applies to every store. */
export const BUSINESS_SETTINGS: SettingsCard[] = [
  { title: 'Business profile', description: 'Name, logo and how to reach you', to: paths.settingsPage.businessProfile, icon: Building2 },
  { title: 'Your focus', description: 'What you use Isowo for, and the tools your menu shows', to: paths.settingsPage.focus, icon: Compass },
  { title: 'Stores', description: 'Add, edit or archive branches', to: paths.settingsPage.stores, icon: Store },
  { title: 'Roles', description: 'Which pages each role may open', to: paths.settingsPage.roles, icon: ShieldCheck },
  { title: 'Staff profiles', description: 'The details new staff give when they join', to: paths.settingsPage.staffProfiles, icon: Users },
  { title: 'Billing', description: 'Trial, plan and payment details', to: paths.settingsPage.billing, icon: CreditCard },
  { title: 'Isowo Shop', description: 'Put your business where customers can find it', to: paths.settingsPage.shop, icon: ShoppingBag },
]

/** Settings → Store Settings: applies to the selected store only. */
export const STORE_SETTINGS: SettingsCard[] = [
  { title: 'Store details', description: 'Receipts, stock alerts, pay rules and loyalty', to: paths.settingsPage.storeDetails, icon: ReceiptText },
  { title: 'Attendance', description: 'Clock-in, location and lateness', to: paths.settingsPage.attendance, icon: Clock },
  { title: 'Credit reminders', description: 'When customers with a balance get a nudge', to: paths.settingsPage.creditReminders, icon: BookOpen },
  { title: 'Payments', description: 'Ways to pay and your bank details', to: paths.settingsPage.payments, icon: Wallet },
  { title: 'Capital and assets', description: 'Money put in and equipment owned', to: paths.settingsPage.capitalAssets, icon: Landmark },
  { title: 'Promotions', description: 'Discounts applied at checkout', to: paths.promotions, icon: Tag },
  { title: 'Tax rates', description: 'Taxes added to sales in this store', to: paths.taxes, icon: Percent },
  { title: 'Bulk operations', description: 'Import and export records in one go', to: paths.settingsPage.bulkOperations, icon: FileSpreadsheet },
]
