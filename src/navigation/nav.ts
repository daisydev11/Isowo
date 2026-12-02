import {
  ArrowLeftRight, Banknote, BookOpen, Building2, CalendarClock, CalendarDays, FileText, Handshake, Landmark, LayoutGrid, Package,
  Percent, ReceiptText, Scale, Settings, ShieldCheck, ShoppingCart, Tag, TrendingUp, Trophy, Truck, UserCog, Users, UsersRound, Wallet,
  type LucideIcon,
} from 'lucide-react'
import { paths } from './paths'

export type NavGroupId = 'business' | 'stock' | 'sales' | 'finance' | 'personal' | 'settings'

export interface NavItem {
  id: string
  label: string
  to: string
  icon: LucideIcon
  /** ⌥ + key. `code` is KeyboardEvent.code; `hint` is what the keycap shows. */
  shortcut?: { code: string; hint: string }
  /** Shows a purple dot until the user opens the page. */
  isNew?: boolean
}

export interface NavGroup {
  id: NavGroupId
  label: string
  /** Opening the group also opens this page. */
  landing?: string
  items: NavItem[]
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'business', label: 'Business Management',
    items: [
      { id: 'dashboard', label: 'Dashboard', to: paths.dashboard, icon: LayoutGrid, shortcut: { code: 'KeyD', hint: '⌥D' } },
      { id: 'customers', label: 'Customers', to: paths.customers, icon: Users, shortcut: { code: 'KeyC', hint: '⌥C' } },
      { id: 'staff', label: 'Staff', to: paths.staff, icon: UserCog },
    ],
  },
  {
    id: 'stock', label: 'Stock Management',
    items: [
      { id: 'partners', label: 'Partners', to: paths.partners, icon: Handshake },
      { id: 'inventory', label: 'Inventory', to: paths.inventory, icon: Package, shortcut: { code: 'KeyI', hint: '⌥I' } },
    ],
  },
  {
    id: 'sales', label: 'Sales Management',
    items: [
      { id: 'new-sale', label: 'New Sale', to: paths.newSale, icon: ShoppingCart, shortcut: { code: 'KeyN', hint: '⌥N' } },
      { id: 'transactions', label: 'Transactions', to: paths.transactions, icon: ReceiptText, shortcut: { code: 'KeyT', hint: '⌥T' } },
      { id: 'promotions', label: 'Promotions', to: paths.promotions, icon: Tag, isNew: true },
    ],
  },
  {
    id: 'finance', label: 'Finance Management',
    items: [
      { id: 'expenses', label: 'Expenses', to: paths.expenses, icon: Wallet },
      { id: 'taxes', label: 'Taxes', to: paths.taxes, icon: Percent },
    ],
  },
  {
    id: 'personal', label: 'Personal',
    items: [
      { id: 'my-payroll', label: 'My Payroll', to: paths.myPayroll, icon: Banknote },
      { id: 'my-attendance', label: 'My Attendance', to: paths.myAttendance, icon: CalendarDays },
    ],
  },
  {
    id: 'settings', label: 'Settings', landing: paths.settingsSection,
    items: [
      { id: 'settings', label: 'Settings', to: paths.settings, icon: Settings },
      { id: 'activity-log', label: 'Activity Log', to: paths.activityLog, icon: ShieldCheck, isNew: true },
    ],
  },
]

/** Icons for the twelve tools behind "Unlock more". Ids match onboarding.service. */
export const TOOL_ICONS: Record<string, LucideIcon> = {
  vendors: Building2,
  'purchase-orders': Truck,
  quotes: FileText,
  bookings: CalendarClock,
  'credit-sales': BookOpen,
  'profit-loss': TrendingUp,
  'balance-sheet': Scale,
  'payment-accounts': Landmark,
  payroll: Banknote,
  leaderboard: Trophy,
  'staff-performance': UsersRound,
  'stock-transfers': ArrowLeftRight,
}

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((group) => group.items)
