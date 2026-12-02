import { Package, UserCog, Users, Wallet, type LucideIcon } from 'lucide-react'
import * as api from '@/services'
import type { CustomerInput, ExpenseInput, ProductInput, StaffInput } from '@/services'
import { PAYMENT_METHOD_LABELS, type PaymentMethod, type ResourceType } from '@/types'
import { dayKey } from '@/utils/date'

export type BulkEntityId = 'customers' | 'stock' | 'staff' | 'expenses'
type Cell = string | number
type Row = Record<string, string>
/** What a row turns into: the input for the create service, or the reasons it cannot be imported. */
export type RowResult<T> = { input: T; errors: [] } | { input: null; errors: string[] }

export interface BulkColumn { header: string; required?: boolean; example: string }

export interface BulkEntity<T = unknown> {
  id: BulkEntityId
  label: string
  /** Lower case, for sentences: "8 customers". */
  noun: [one: string, many: string]
  resource: ResourceType
  icon: LucideIcon
  columns: BulkColumn[]
  exportRows: () => Promise<Cell[][]>
  /** Loads whatever validation needs (existing emails, category names). */
  prepare: () => Promise<(row: Row) => RowResult<T>>
  create: (input: T) => Promise<unknown>
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const done = <T,>(input: T, errors: string[]): RowResult<T> => (errors.length ? { input: null, errors } : { input, errors: [] })
const optional = (value: string) => value || undefined

/** Reads "12,500.50" or "₦12500". Returns null for anything that is not a number of 0 or more. */
function amount(value: string): number | null {
  const number = Number(value.replace(/[₦,\s]/g, ''))
  return value.trim() !== '' && Number.isFinite(number) && number >= 0 ? number : null
}

const customers: BulkEntity<CustomerInput> = {
  id: 'customers', label: 'Customers', noun: ['customer', 'customers'], resource: 'Customer', icon: Users,
  columns: [
    { header: 'Name', required: true, example: 'Ngozi Eze' }, { header: 'Phone', example: '08031234567' }, { header: 'Email', example: 'ngozi@example.com' },
    { header: 'Address', example: '4 Market Road, Enugu' }, { header: 'Tag', example: 'Regular' }, { header: 'Notes', example: 'Prefers delivery' },
  ],
  exportRows: async () => (await api.listCustomers()).filter((c) => !c.isWalkIn).map((c) => [c.name, c.phone ?? '', c.email ?? '', c.address ?? '', c.tag ?? '', c.notes ?? '']),
  prepare: async () => {
    const existing = new Set((await api.listCustomers()).map((c) => c.name.trim().toLowerCase()))
    return (row) => {
      const errors: string[] = []
      if (row.Name.length < 2) errors.push('Name is missing')
      else if (existing.has(row.Name.toLowerCase())) errors.push('A customer with this name already exists')
      if (row.Email && !EMAIL.test(row.Email)) errors.push('Email is not valid')
      if (row.Phone && row.Phone.replace(/\D/g, '').length < 7) errors.push('Phone needs at least 7 digits')
      return done({ name: row.Name, phone: optional(row.Phone), email: optional(row.Email.toLowerCase()), address: optional(row.Address), tag: optional(row.Tag), notes: optional(row.Notes) }, errors)
    }
  },
  create: api.createCustomer,
}

const stock: BulkEntity<ProductInput> = {
  id: 'stock', label: 'Stock', noun: ['item', 'items'], resource: 'Inventory', icon: Package,
  columns: [
    { header: 'Name', required: true, example: 'Peak Milk 400g' }, { header: 'Type', example: 'product' }, { header: 'SKU', example: 'PM-400' }, { header: 'Category', example: 'Provisions' },
    { header: 'Cost Price', required: true, example: '2100' }, { header: 'Selling Price', required: true, example: '2500' }, { header: 'Quantity', example: '24' }, { header: 'Reorder Level', example: '6' },
  ],
  exportRows: async () => (await api.listProducts({ status: 'active' })).map((p) => [p.name, p.type, p.sku ?? '', p.category ?? '', p.costPrice, p.sellingPrice, p.variants.length ? p.variants.reduce((sum, v) => sum + v.stock, 0) : p.quantity, p.reorderLevel]),
  prepare: async () => (row) => {
    const errors: string[] = []
    const type = row.Type.toLowerCase() || 'product'
    const cost = amount(row['Cost Price'])
    const price = amount(row['Selling Price'])
    const quantity = row.Quantity ? amount(row.Quantity) : 0
    const reorder = row['Reorder Level'] ? amount(row['Reorder Level']) : undefined
    if (row.Name.length < 2) errors.push('Name is missing')
    if (type !== 'product' && type !== 'service') errors.push('Type must be product or service')
    if (cost === null) errors.push('Cost Price must be a number')
    if (price === null) errors.push('Selling Price must be a number')
    if (quantity === null || (quantity !== null && !Number.isInteger(quantity))) errors.push('Quantity must be a whole number')
    if (reorder === null) errors.push('Reorder Level must be a number')
    return done({
      name: row.Name, type: type === 'service' ? 'service' : 'product', sku: optional(row.SKU), category: optional(row.Category), costPrice: cost ?? 0, sellingPrice: price ?? 0,
      quantity: type === 'service' ? 0 : (quantity ?? 0), reorderLevel: reorder ?? undefined, status: 'active',
    }, errors)
  },
  create: api.createProduct,
}

const staff: BulkEntity<StaffInput> = {
  id: 'staff', label: 'Staff', noun: ['staff member', 'staff members'], resource: 'Staff', icon: UserCog,
  columns: [
    { header: 'Full Name', required: true, example: 'Tunde Bello' }, { header: 'Email', required: true, example: 'tunde@example.com' }, { header: 'Phone', example: '08051234567' },
    { header: 'Role', required: true, example: 'cashier' }, { header: 'Monthly Salary', example: '80000' },
  ],
  exportRows: async () => (await api.listStaff()).map((s) => [s.fullName, s.email, s.phone ?? '', s.role, s.monthlySalary]),
  prepare: async () => {
    const taken = new Set((await api.listStaff()).map((s) => s.email.toLowerCase()))
    return (row) => {
      const errors: string[] = []
      const role = row.Role.toLowerCase()
      const email = row.Email.toLowerCase()
      const salary = row['Monthly Salary'] ? amount(row['Monthly Salary']) : 0
      if (row['Full Name'].length < 2) errors.push('Full Name is missing')
      if (!EMAIL.test(email)) errors.push('Email is missing or not valid')
      else if (taken.has(email)) errors.push('Someone on your team already uses this email')
      if (role !== 'manager' && role !== 'cashier' && role !== 'staff') errors.push('Role must be manager, cashier or staff')
      if (salary === null) errors.push('Monthly Salary must be a number')
      taken.add(email)
      return done({ fullName: row['Full Name'], email, phone: optional(row.Phone), role: role === 'manager' ? 'manager' : role === 'cashier' ? 'cashier' : 'staff', monthlySalary: salary ?? 0 }, errors)
    }
  },
  create: api.createStaff,
}

const METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]

const expenses: BulkEntity<ExpenseInput> = {
  id: 'expenses', label: 'Expenses', noun: ['expense', 'expenses'], resource: 'Expense', icon: Wallet,
  columns: [
    { header: 'Date', required: true, example: dayKey(new Date()) }, { header: 'Description', required: true, example: 'Generator fuel' }, { header: 'Category', required: true, example: 'Fuel and power' },
    { header: 'Amount', required: true, example: '15000' }, { header: 'Payment Method', example: 'cash' }, { header: 'Note', example: '25 litres' },
  ],
  exportRows: async () => (await api.listExpenses()).map((e) => [dayKey(e.date), e.description, e.categoryName, e.amount, e.paymentMethod, e.note ?? '']),
  prepare: async () => {
    const categories = await api.listExpenseCategories()
    const byName = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]))
    return (row) => {
      const errors: string[] = []
      const date = /^\d{4}-\d{2}-\d{2}$/.test(row.Date) ? new Date(`${row.Date}T12:00:00`) : null
      const value = amount(row.Amount)
      const method = (row['Payment Method'].toLowerCase() || 'cash') as PaymentMethod
      const categoryId = byName.get(row.Category.toLowerCase())
      if (!date || Number.isNaN(date.getTime())) errors.push('Date must look like 2026-01-31')
      if (row.Description.length < 2) errors.push('Description is missing')
      if (!categoryId) errors.push(row.Category ? `Category “${row.Category}” does not exist. Add it under Expenses → Categories first` : 'Category is missing')
      if (value === null || value === 0) errors.push('Amount must be a number above 0')
      if (!METHODS.includes(method)) errors.push(`Payment Method must be one of ${METHODS.join(', ')}`)
      return done({ description: row.Description, categoryId: categoryId ?? '', amount: value ?? 0, paymentMethod: method, date: row.Date, note: optional(row.Note) }, errors)
    }
  },
  create: api.createExpense,
}

export const BULK_ENTITIES = [customers, stock, staff, expenses] as BulkEntity[]
export const bulkEntity = (id: string | null): BulkEntity => BULK_ENTITIES.find((e) => e.id === id) ?? BULK_ENTITIES[0]
