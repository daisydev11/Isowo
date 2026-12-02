import { CalendarDays, FileSignature, FileText, MailQuestion, Pencil, Plus, Trash2, UserCheck, UserCog, UserX } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BulkOperationsDialog } from '@/components/customers/BulkOperationsDialog'
import { ConfirmDialog, CountTabs, DataTable, EmptyState, ListToolbar, PageHeader, StatCard, StatGrid, TablePagination, type FilterChip, type RowAction } from '@/components/shared'
import { QuickTour } from '@/components/staff/QuickTour'
import { StaffForm } from '@/components/staff/StaffForm'
import { staffBulkSpec } from '@/components/staff/staffBulk'
import { ACCOUNT_LABELS, staffColumns, staffSearchText, staffSortOptions, staffSortValue } from '@/components/staff/staffColumns'
import { Button } from '@/components/ui/button'
import { DropdownMenuCheckboxItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { useStaffList, useStaffSummary } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useSession } from '@/hooks/useAuth'
import { useListState } from '@/hooks/useListState'
import { paths } from '@/navigation/paths'
import { deactivateStaff, deleteStaff, reactivateStaff } from '@/services'
import { STAFF_ROLE_LABELS, type StaffAccountStatus, type StaffMember, type StaffRole } from '@/types'
import { plural } from '@/utils/format'

type Tab = 'active' | 'deactivated'
const ROLE_FILTERS: StaffRole[] = ['owner', 'manager', 'cashier', 'staff']
const STATUS_FILTERS: StaffAccountStatus[] = ['active', 'invite_pending', 'contract_pending']
const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((entry) => entry !== item) : [...list, item])

export default function StaffPage() {
  const { store } = useSession()
  const [tab, setTab] = useState<Tab>('active')
  const [roles, setRoles] = useState<StaffRole[]>([])
  const [statuses, setStatuses] = useState<StaffAccountStatus[]>([])
  const [sortChoice, setSortChoice] = useState('default')
  const [form, setForm] = useState<{ open: boolean; member: StaffMember | null }>({ open: false, member: null })
  const [bulkOpen, setBulkOpen] = useState(false)
  const [confirm, setConfirm] = useState<{ kind: 'deactivate' | 'delete'; member: StaffMember } | null>(null)

  const summary = useStaffSummary()
  const staff = useStaffList({ deactivated: tab === 'deactivated' })
  const filteredRows = useMemo(
    () => (staff.data ?? []).filter((s) => (roles.length === 0 || roles.includes(s.role)) && (statuses.length === 0 || statuses.includes(s.accountStatus))),
    [staff.data, roles, statuses],
  )
  const list = useListState({ rows: filteredRows, searchText: staffSearchText, sortValue: staffSortValue })
  const activeCount = summary.data ? summary.data.active + summary.data.contractPending + summary.data.invitePending : undefined

  const closeConfirm = () => setConfirm(null)
  const deactivate = useAppMutation(deactivateStaff, { errorTitle: 'Staff member not deactivated', success: (s) => ({ title: 'Staff member deactivated', detail: `${s.fullName} can no longer log in. Their records are kept.` }), onSuccess: closeConfirm })
  const reactivate = useAppMutation(reactivateStaff, { errorTitle: 'Staff member not reactivated', success: (s) => ({ title: 'Staff member reactivated', detail: `${s.fullName} is back on the active team.` }) })
  const remove = useAppMutation((member: StaffMember) => deleteStaff(member.id), {
    errorTitle: 'Staff member not deleted',
    success: (_, member) => ({ title: 'Staff member deleted', detail: `${member.fullName} was removed from your team.` }),
    onSuccess: closeConfirm,
  })

  const clearFilters = () => { setRoles([]); setStatuses([]) }
  const chips: FilterChip[] = [
    ...roles.map((role) => ({ id: `role-${role}`, label: `Role: ${STAFF_ROLE_LABELS[role]}`, onRemove: () => setRoles(toggle(roles, role)) })),
    ...statuses.map((status) => ({ id: `status-${status}`, label: `Account: ${ACCOUNT_LABELS[status]}`, onRemove: () => setStatuses(toggle(statuses, status)) })),
  ]
  const keepOpen = (event: Event) => event.preventDefault()
  const filterMenu = (
    <>
      <DropdownMenuLabel>Role</DropdownMenuLabel>
      {ROLE_FILTERS.map((role) => <DropdownMenuCheckboxItem key={role} onSelect={keepOpen} checked={roles.includes(role)} onCheckedChange={() => setRoles(toggle(roles, role))}>{STAFF_ROLE_LABELS[role]}</DropdownMenuCheckboxItem>)}
      {tab === 'active' && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Account</DropdownMenuLabel>
          {STATUS_FILTERS.map((status) => <DropdownMenuCheckboxItem key={status} onSelect={keepOpen} checked={statuses.includes(status)} onCheckedChange={() => setStatuses(toggle(statuses, status))}>{ACCOUNT_LABELS[status]}</DropdownMenuCheckboxItem>)}
        </>
      )}
    </>
  )

  const changeSort = (value: string) => {
    setSortChoice(value)
    const [key, direction] = value.split(':')
    list.setSort(direction === 'asc' || direction === 'desc' ? { key, direction } : null)
  }
  const openAdd = () => setForm({ open: true, member: null })

  const rowActions = (row: StaffMember): RowAction[] => {
    const owner = row.role === 'owner'
    return [
      { label: 'Edit', icon: Pencil, onSelect: () => setForm({ open: true, member: row }) },
      row.accountStatus === 'deactivated'
        ? { label: 'Reactivate', icon: UserCheck, onSelect: () => reactivate.mutate(row.id) }
        : { label: owner ? 'Deactivate (owner)' : 'Deactivate', icon: UserX, disabled: owner, onSelect: () => setConfirm({ kind: 'deactivate', member: row }) },
      { label: owner ? 'Delete (owner)' : 'Delete', icon: Trash2, destructive: true, disabled: owner, onSelect: () => setConfirm({ kind: 'delete', member: row }) },
    ]
  }

  const filtering = chips.length > 0 || list.search.trim() !== ''
  const empty = filtering ? (
    <EmptyState icon={UserCog} title="No staff match" description="Try a different name, email, phone number or staff ID, or clear the filters." action={<Button variant="outline" onClick={() => { clearFilters(); list.setSearch('') }}>Clear search and filters</Button>} />
  ) : tab === 'deactivated' ? (
    <EmptyState icon={UserX} title="Nobody is deactivated" description="When someone leaves, deactivate them. They are listed here with their records and can be brought back." />
  ) : (
    <EmptyState icon={UserCog} title="No staff yet" description="Add the people who work with you so each sale shows who recorded it." action={<Button onClick={openAdd}><Plus /> Add Staff</Button>} />
  )

  return (
    <div className="space-y-5">
      <PageHeader
        title="Staff"
        badge={<QuickTour />}
        subtitle={`The team working at ${store.name}`}
        actions={
          <>
            <Button asChild variant="outline"><Link to={paths.settingsPage.attendance}><CalendarDays /> Attendance</Link></Button>
            <Button variant="outline" onClick={() => setBulkOpen(true)}><FileText /> Bulk Operations</Button>
            <Button onClick={openAdd}><Plus /> Add Staff</Button>
          </>
        }
      />

      <StatGrid>
        <StatCard label="Active" icon={UserCheck} value={summary.data?.active ?? 0} loading={summary.isLoading} />
        <StatCard label="Contract pending" icon={FileSignature} value={summary.data?.contractPending ?? 0} loading={summary.isLoading} />
        <StatCard label="Invite pending" icon={MailQuestion} value={summary.data?.invitePending ?? 0} loading={summary.isLoading} />
        <StatCard label="Deactivated" icon={UserX} value={summary.data?.deactivated ?? 0} loading={summary.isLoading} />
      </StatGrid>

      <CountTabs<Tab>
        tabs={[{ value: 'active', label: 'Active', count: activeCount }, { value: 'deactivated', label: 'Deactivated', count: summary.data?.deactivated }]}
        value={tab}
        onValueChange={(next) => { setTab(next); clearFilters(); list.setSearch('') }}
      />

      <ListToolbar
        search={list.search}
        onSearchChange={list.setSearch}
        searchPlaceholder="Search name, email, phone or staff ID"
        filterMenu={filterMenu}
        filterCount={chips.length}
        sortOptions={staffSortOptions}
        sortValue={sortChoice}
        onSortChange={changeSort}
        sortLabel={sortChoice === 'default' ? 'Sort' : undefined}
        chips={chips}
        resultSummary={chips.length > 0 ? plural(list.total, 'staff member') : undefined}
        onClearAll={clearFilters}
      />

      <DataTable
        columns={staffColumns}
        rows={list.pageRows}
        rowKey={(row) => row.id}
        sort={list.sort}
        onSortToggle={(key) => { setSortChoice('default'); list.toggleSort(key) }}
        rowActions={rowActions}
        loading={staff.isLoading}
        error={staff.error}
        onRetry={() => void staff.refetch()}
        empty={empty}
        minWidth={880}
      />
      <TablePagination page={list.page} pageCount={list.pageCount} pageSize={list.pageSize} total={list.total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} />

      <StaffForm open={form.open} onOpenChange={(open) => setForm((current) => ({ ...current, open }))} member={form.member} />
      <BulkOperationsDialog open={bulkOpen} onOpenChange={setBulkOpen} rows={list.filtered} spec={staffBulkSpec} />
      <ConfirmDialog
        open={Boolean(confirm)}
        onOpenChange={(open) => !open && closeConfirm()}
        title={confirm?.kind === 'delete' ? `Delete ${confirm.member.fullName}?` : `Deactivate ${confirm?.member.fullName ?? 'staff member'}?`}
        description={confirm?.kind === 'delete' ? 'This removes them from your team for good and cannot be undone. Sales they recorded keep their name.' : 'They lose access straight away and move to the Deactivated tab. Their sales, pay and attendance records are kept, and you can reactivate them later.'}
        confirmLabel={confirm?.kind === 'delete' ? 'Delete staff member' : 'Deactivate'}
        destructive
        loading={deactivate.isPending || remove.isPending}
        onConfirm={() => confirm && (confirm.kind === 'delete' ? remove.mutate(confirm.member) : deactivate.mutate(confirm.member.id))}
      />
    </div>
  )
}
