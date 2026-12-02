import type { BulkSpec } from '@/components/customers/BulkOperationsDialog'
import { optional, rules } from '@/components/customers/useFieldForm'
import { createStaff, type StaffInput } from '@/services'
import { STAFF_ROLE_LABELS, type StaffMember } from '@/types'
import { ACCOUNT_LABELS } from './staffColumns'

const ROLE_BY_LABEL: Record<string, StaffInput['role']> = { manager: 'manager', cashier: 'cashier', staff: 'staff' }

export const staffBulkSpec: BulkSpec<StaffMember, StaffInput> = {
  noun: 'staff member',
  resourceType: 'Staff',
  fileName: 'isowo-staff',
  headers: ['Name', 'Email', 'Phone', 'Role', 'Monthly salary', 'Start date', 'Staff ID', 'Account'],
  required: ['Name', 'Email'],
  toCells: (s) => [s.fullName, s.email, s.phone, STAFF_ROLE_LABELS[s.role], s.monthlySalary, s.startDate, s.staffCode, ACCOUNT_LABELS[s.accountStatus]],
  exampleRow: ['Chidi Okafor', 'chidi@example.com', '+234 803 555 0100', 'Cashier', '85000', '2026-01-05', '', ''],
  toInput: (cells) => {
    if (!cells.Name) return 'Name is empty.'
    if (!cells.Email) return 'Email is empty.'
    if (rules.email(cells.Email)) return `"${cells.Email}" is not a valid email address.`
    if (rules.phone(cells.Phone)) return `"${cells.Phone}" is not a valid phone number.`
    const role = ROLE_BY_LABEL[(cells.Role || 'staff').toLowerCase()]
    if (!role) return `Role "${cells.Role}" is not one of Manager, Cashier or Staff.`
    const salary = cells['Monthly salary'].replace(/[₦,\s]/g, '')
    if (rules.amount(salary)) return `Monthly salary "${cells['Monthly salary']}" is not a number.`
    const start = cells['Start date']
    if (start && !/^\d{4}-\d{2}-\d{2}$/.test(start)) return `Start date "${start}" should look like 2026-01-05.`
    return { fullName: cells.Name, email: cells.Email.toLowerCase(), phone: optional(cells.Phone), role, monthlySalary: Number(salary) || 0, startDate: optional(start) }
  },
  save: createStaff,
}
