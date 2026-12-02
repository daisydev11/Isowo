import { useEffect, useMemo, useState } from 'react'
import { optional, rules, useFieldForm, type FieldValidators } from '@/components/customers/useFieldForm'
import { FormField, SlideOver } from '@/components/shared'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useSettings } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { createStaff, updateStaff, type StaffInput } from '@/services'
import { STAFF_ROLE_LABELS, type StaffAccountStatus, type StaffMember, type StaffRole } from '@/types'
import { ACCOUNT_LABELS } from './staffColumns'
import { PERMISSION_PAGES, roleDefaults, samePermissions } from './staffPermissions'

type Values = { fullName: string; email: string; phone: string; salary: string; startDate: string }
type AssignableRole = Exclude<StaffRole, 'owner'>

const EMPTY: Values = { fullName: '', email: '', phone: '', salary: '', startDate: '' }
const ROLES: AssignableRole[] = ['manager', 'cashier', 'staff']
const ROLE_HINTS: Record<AssignableRole, string> = {
  manager: 'Runs the store day to day and sees most pages.',
  cashier: 'Records sales and looks up customers.',
  staff: 'Records sales and sees their own pay and attendance.',
}
const STATUSES: StaffAccountStatus[] = ['active', 'invite_pending', 'contract_pending']

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Leave out to add a new staff member. */
  member?: StaffMember | null
}

export function StaffForm({ open, onOpenChange, member }: Props) {
  const editing = Boolean(member)
  const owner = member?.role === 'owner'
  const settings = useSettings()
  const roles = settings.data?.roles
  const [role, setRole] = useState<AssignableRole>('cashier')
  const [status, setStatus] = useState<StaffAccountStatus>('invite_pending')
  const [permissions, setPermissions] = useState<string[]>([])
  const validators = useMemo<FieldValidators<Values>>(
    () => ({
      fullName: rules.required('their full name'),
      email: (value) => rules.required('their email address')(value) ?? rules.email(value),
      phone: rules.phone,
      salary: rules.amount,
      startDate: (value) => (!value || !Number.isNaN(Date.parse(value)) ? null : 'Choose a valid date.'),
    }),
    [],
  )
  const form = useFieldForm<Values>('staff', EMPTY, validators)
  const { reset } = form

  useEffect(() => {
    if (!open) return
    const nextRole: AssignableRole = member && member.role !== 'owner' ? member.role : 'cashier'
    setRole(nextRole)
    setStatus(member?.accountStatus === 'deactivated' ? 'active' : member?.accountStatus ?? 'invite_pending')
    setPermissions(member?.permissions ?? roleDefaults(member?.role ?? nextRole, roles))
    reset(member ? { fullName: member.fullName, email: member.email, phone: member.phone ?? '', salary: member.monthlySalary ? String(member.monthlySalary) : '', startDate: member.startDate ?? '' } : EMPTY)
    // Roles only seed the defaults; reloading them must not wipe what was typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, member, reset])

  const save = useAppMutation((input: StaffInput) => {
    if (!member) return createStaff(input)
    // The owner's role and status are fixed, so they are left out of the change.
    const { role: nextRole, accountStatus, permissions: nextPermissions, ...rest } = input
    return updateStaff(member.id, owner ? rest : { ...rest, role: nextRole, accountStatus, permissions: nextPermissions })
  }, {
    errorTitle: 'Staff member not saved',
    success: (saved) => (editing ? { title: 'Staff member updated', detail: `Changes to ${saved.fullName} are saved.` } : { title: 'Staff member added', detail: `${saved.fullName} joins as ${saved.staffCode}. Their invite is pending.` }),
    onSuccess: () => onOpenChange(false),
  })

  const changeRole = (next: AssignableRole) => {
    // Keep hand-picked pages; otherwise follow the new role's defaults.
    if (samePermissions(permissions, roleDefaults(role, roles))) setPermissions(roleDefaults(next, roles))
    setRole(next)
  }
  const togglePage = (id: string) => setPermissions((current) => (current.includes(id) ? current.filter((page) => page !== id) : [...current, id]))

  const submit = () => {
    if (!form.validateAll()) return
    const v = form.values
    save.mutate({
      fullName: v.fullName.trim(), email: v.email.trim().toLowerCase(), phone: optional(v.phone), role, monthlySalary: Number(v.salary) || 0,
      startDate: optional(v.startDate), permissions: samePermissions(permissions, roleDefaults(role, roles)) ? undefined : permissions,
      accountStatus: editing && member?.accountStatus !== 'deactivated' ? status : undefined,
    })
  }

  return (
    <SlideOver
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Edit staff member' : 'Add staff member'}
      description={editing ? `Update the details you hold for ${member?.fullName}.` : 'They get a staff ID straight away, and an invite to set up their login.'}
      onSubmit={submit}
      submitLabel={editing ? 'Save changes' : 'Add staff'}
      submitting={save.isPending}
      submitFaded={form.hasErrors}
      wide
    >
      <FormField label="Full name" htmlFor={form.id('fullName')} error={form.errors.fullName}>
        <Input {...form.field('fullName')} placeholder="e.g. Chidi Okafor" autoComplete="off" autoFocus />
      </FormField>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="Email" htmlFor={form.id('email')} error={form.errors.email} hint={owner ? 'Also the email the owner logs in with.' : undefined}>
          <Input {...form.field('email')} type="email" placeholder="name@example.com" autoComplete="off" disabled={owner} />
        </FormField>
        <FormField label="Phone (optional)" htmlFor={form.id('phone')} error={form.errors.phone}>
          <Input {...form.field('phone')} type="tel" inputMode="tel" placeholder="+234 803 555 0100" autoComplete="off" />
        </FormField>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="Role" htmlFor="staff-role" hint={owner ? "The owner's role cannot be changed." : ROLE_HINTS[role]}>
          {owner ? (
            <Input id="staff-role" value="Owner" placeholder="Owner" disabled readOnly />
          ) : (
            <Select value={role} onValueChange={(next) => changeRole(next as AssignableRole)}>
              <SelectTrigger id="staff-role"><SelectValue placeholder="Choose a role" /></SelectTrigger>
              <SelectContent>{ROLES.map((option) => <SelectItem key={option} value={option}>{STAFF_ROLE_LABELS[option]}</SelectItem>)}</SelectContent>
            </Select>
          )}
        </FormField>
        {editing && !owner && member?.accountStatus !== 'deactivated' && (
          <FormField label="Account" htmlFor="staff-status" hint="Move to Active once they accept the invite and sign.">
            <Select value={status} onValueChange={(next) => setStatus(next as StaffAccountStatus)}>
              <SelectTrigger id="staff-status"><SelectValue placeholder="Choose a status" /></SelectTrigger>
              <SelectContent>{STATUSES.map((option) => <SelectItem key={option} value={option}>{ACCOUNT_LABELS[option]}</SelectItem>)}</SelectContent>
            </Select>
          </FormField>
        )}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="Monthly salary (optional)" htmlFor={form.id('salary')} error={form.errors.salary} hint="In naira, before commission and allowances.">
          <Input {...form.field('salary')} inputMode="decimal" placeholder="e.g. 85000" leading={<span className="text-sm font-semibold">₦</span>} />
        </FormField>
        <FormField label="Start date (optional)" htmlFor={form.id('startDate')} error={form.errors.startDate}>
          <Input {...form.field('startDate')} type="date" placeholder="yyyy-mm-dd" />
        </FormField>
      </div>

      <fieldset>
        <legend className="text-sm font-semibold">Permissions</legend>
        {owner ? (
          <p className="mt-1.5 text-[13px] text-muted-foreground">The owner can open every page. This cannot be narrowed.</p>
        ) : (
          <>
            <p className="mt-1 text-[13px] text-muted-foreground">
              Pages this person can open. Starts from the {STAFF_ROLE_LABELS[role]} role.{' '}
              {!samePermissions(permissions, roleDefaults(role, roles)) && <button type="button" className="font-semibold text-primary hover:underline" onClick={() => setPermissions(roleDefaults(role, roles))}>Reset to role</button>}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-card-border bg-card p-4">
              {PERMISSION_PAGES.map((page) => (
                <label key={page.id} className="flex cursor-pointer items-center gap-2.5 text-sm">
                  <Checkbox checked={permissions.includes(page.id)} onCheckedChange={() => togglePage(page.id)} />
                  {page.label}
                </label>
              ))}
            </div>
          </>
        )}
      </fieldset>
    </SlideOver>
  )
}
