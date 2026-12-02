import { Crown, Mail, MailQuestion, Phone, ShieldCheck, FileSignature, UserX } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { DataTableColumn } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { STAFF_ROLE_LABELS, type StaffAccountStatus, type StaffMember } from '@/types'
import { cn } from '@/utils/cn'

export const ACCOUNT_LABELS: Record<StaffAccountStatus, string> = {
  active: 'Active',
  invite_pending: 'Invite pending',
  contract_pending: 'Contract pending',
  deactivated: 'Deactivated',
}

const ACCOUNT_STYLE: Record<StaffAccountStatus, { icon: LucideIcon; className: string }> = {
  active: { icon: ShieldCheck, className: 'bg-primary text-primary-foreground' },
  invite_pending: { icon: MailQuestion, className: 'bg-primary-soft text-primary' },
  contract_pending: { icon: FileSignature, className: 'bg-warning/15 text-warning' },
  deactivated: { icon: UserX, className: 'bg-muted text-muted-foreground' },
}

export function AccountBadge({ status }: { status: StaffAccountStatus }) {
  const { icon: Icon, className } = ACCOUNT_STYLE[status]
  return <Badge className={cn('px-2.5 py-1', className)}><Icon /> {ACCOUNT_LABELS[status]}</Badge>
}

export function RoleBadge({ role }: { role: StaffMember['role'] }) {
  if (role === 'owner') return <Badge className="bg-warning px-2.5 py-1 text-white dark:text-background"><Crown /> Owner</Badge>
  return <Badge variant="outline" className="px-2.5 py-1">{STAFF_ROLE_LABELS[role]}</Badge>
}

export const staffSortOptions = [
  { value: 'default', label: 'Staff ID order' },
  { value: 'fullName:asc', label: 'Name A to Z' },
  { value: 'createdAt:desc', label: 'Newest first' },
  { value: 'role:asc', label: 'Role' },
]

const ROLE_ORDER: Record<StaffMember['role'], number> = { owner: 0, manager: 1, cashier: 2, staff: 3 }

export function staffSortValue(row: StaffMember, key: string): string | number | null {
  switch (key) {
    case 'fullName': return row.fullName
    case 'email': return row.email
    case 'accountStatus': return ACCOUNT_LABELS[row.accountStatus]
    case 'role': return ROLE_ORDER[row.role]
    case 'phone': return row.phone ?? ''
    case 'createdAt': return row.createdAt
    default: return null
  }
}

export const staffSearchText = (row: StaffMember) => [row.fullName, row.email, row.phone, row.staffCode].filter(Boolean).join(' ')

export const staffColumns: DataTableColumn<StaffMember>[] = [
  {
    key: 'fullName', header: 'Staff Member', sortable: true,
    cell: (row) => (
      <div className="min-w-0">
        <p className="truncate text-[15px] font-semibold leading-5">{row.fullName}</p>
        <p className="tabular text-[13px] text-muted-foreground">{row.staffCode}</p>
      </div>
    ),
  },
  {
    key: 'email', header: 'Email', sortable: true,
    cell: (row) => <span className="inline-flex max-w-[280px] items-center gap-2"><Mail className="size-4 shrink-0 text-muted-foreground" /><span className="truncate">{row.email}</span></span>,
  },
  { key: 'accountStatus', header: 'Account', sortable: true, cell: (row) => <AccountBadge status={row.accountStatus} /> },
  { key: 'role', header: 'Role', sortable: true, cell: (row) => <RoleBadge role={row.role} /> },
  {
    key: 'phone', header: 'Phone', sortable: true,
    cell: (row) => (row.phone ? <span className="tabular inline-flex items-center gap-2 whitespace-nowrap"><Phone className="size-4 text-muted-foreground" />{row.phone}</span> : <span className="text-muted-foreground">-</span>),
  },
]
