import { NAV_GROUPS } from '@/navigation/nav'
import type { CustomRole, RolePermissions, Settings, StaffRole } from '@/types'
import { STAFF_ROLE_LABELS } from '@/types'

/** One column of the permission matrix: a built-in role or one the owner added. */
export interface RoleColumn {
  id: string
  name: string
  description: string
  kind: 'owner' | 'builtIn' | 'custom'
  allowed: string[]
}

export interface RolesDraft {
  roles: RolePermissions[]
  customRoles: CustomRole[]
}

const BUILT_IN_ORDER: StaffRole[] = ['owner', 'manager', 'cashier', 'staff']
const DESCRIPTIONS: Record<StaffRole, string> = {
  owner: 'Opens every page. This role is locked so you can never shut yourself out.',
  manager: 'Runs the store day to day: stock, staff, sales and money out.',
  cashier: 'Sells, takes payment and looks up customers.',
  staff: 'Basic access for the rest of the team.',
}

/** Every page a role can be allowed to open, in sidebar order. */
export const PAGE_GROUPS = NAV_GROUPS.map((group) => ({ id: group.id, label: group.label, pages: group.items.map((item) => ({ id: item.id, label: item.label })) }))
export const ALL_PAGE_IDS = PAGE_GROUPS.flatMap((group) => group.pages.map((page) => page.id))

export function draftFrom(settings: Settings | undefined): RolesDraft {
  return { roles: settings?.roles ?? [], customRoles: settings?.customRoles ?? [] }
}

export function columnsOf(draft: RolesDraft): RoleColumn[] {
  const builtIn = BUILT_IN_ORDER.map<RoleColumn>((role) => ({
    id: role, name: STAFF_ROLE_LABELS[role], description: DESCRIPTIONS[role], kind: role === 'owner' ? 'owner' : 'builtIn',
    allowed: role === 'owner' ? ALL_PAGE_IDS : (draft.roles.find((r) => r.role === role)?.allowed ?? []),
  }))
  const custom = draft.customRoles.map<RoleColumn>((role) => ({ id: role.id, name: role.name, description: role.description || 'A role you added.', kind: 'custom', allowed: role.allowed }))
  return [...builtIn, ...custom]
}

/** Returns a new draft with one page switched on or off for one role. The owner never changes. */
export function togglePage(draft: RolesDraft, roleId: string, pageId: string, on: boolean): RolesDraft {
  const next = (allowed: string[]) => (on ? Array.from(new Set([...allowed, pageId])) : allowed.filter((id) => id !== pageId))
  return {
    roles: draft.roles.map((r) => (r.role === roleId && r.role !== 'owner' ? { ...r, allowed: next(r.allowed) } : r)),
    customRoles: draft.customRoles.map((r) => (r.id === roleId ? { ...r, allowed: next(r.allowed) } : r)),
  }
}
