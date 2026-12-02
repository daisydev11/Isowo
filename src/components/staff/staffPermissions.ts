import type { RolePermissions, StaffRole } from '@/types'

/** Pages a staff member can be allowed to open. Ids match the sidebar and the Roles setting. */
export const PERMISSION_PAGES: { id: string; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'customers', label: 'Customers' },
  { id: 'staff', label: 'Staff' },
  { id: 'partners', label: 'Partners' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'new-sale', label: 'New Sale' },
  { id: 'transactions', label: 'Transactions' },
  { id: 'promotions', label: 'Promotions' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'taxes', label: 'Taxes' },
  { id: 'my-payroll', label: 'My Payroll' },
  { id: 'my-attendance', label: 'My Attendance' },
]

const FALLBACK: Record<StaffRole, string[]> = {
  owner: PERMISSION_PAGES.map((page) => page.id),
  manager: PERMISSION_PAGES.map((page) => page.id),
  cashier: ['dashboard', 'customers', 'new-sale', 'transactions', 'my-payroll', 'my-attendance'],
  staff: ['dashboard', 'new-sale', 'my-payroll', 'my-attendance'],
}

/** What a role may open, taken from Settings > Roles when it has loaded. */
export function roleDefaults(role: StaffRole, roles: RolePermissions[] | undefined): string[] {
  const allowed = roles?.find((entry) => entry.role === role)?.allowed
  if (!allowed) return FALLBACK[role]
  if (allowed.includes('*')) return PERMISSION_PAGES.map((page) => page.id)
  return PERMISSION_PAGES.map((page) => page.id).filter((id) => allowed.includes(id))
}

export const samePermissions = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id))
