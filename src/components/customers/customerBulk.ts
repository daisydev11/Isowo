import { createCustomer, type CustomerInput } from '@/services'
import type { CustomerWithStats } from '@/types'
import { formatDate } from '@/utils/format'
import type { BulkSpec } from './BulkOperationsDialog'
import { optional, rules } from './useFieldForm'

export const customerBulkSpec: BulkSpec<CustomerWithStats, CustomerInput> = {
  noun: 'customer',
  resourceType: 'Customer',
  fileName: 'isowo-customers',
  headers: ['Name', 'Phone', 'Email', 'Address', 'Tag', 'Notes', 'Customer ID', 'Total spend', 'Visits', 'Last visit'],
  required: ['Name'],
  toCells: (c) => [c.name, c.phone, c.email, c.address, c.tag, c.notes, c.code, c.totalSpend, c.visits, c.lastVisit ? formatDate(c.lastVisit) : ''],
  exampleRow: ['Amaka Johnson', '+234 803 555 0100', 'amaka@example.com', '12 Market Road, Yaba', 'Regular', 'Prefers pickup', '', '', '', ''],
  toInput: (cells) => {
    const name = cells.Name
    if (!name) return 'Name is empty.'
    if (name.toLowerCase() === 'walk-in customer') return 'Walk-in Customer is built in already.'
    if (rules.email(cells.Email)) return `"${cells.Email}" is not a valid email address.`
    if (rules.phone(cells.Phone)) return `"${cells.Phone}" is not a valid phone number.`
    return { name, phone: optional(cells.Phone), email: optional(cells.Email), address: optional(cells.Address), tag: optional(cells.Tag), notes: optional(cells.Notes) }
  },
  save: createCustomer,
}
