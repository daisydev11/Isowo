import type { DateRange, Expense, ExpenseCategory, ExpenseWithCategory, ID, PaymentMethod } from '@/types'
import { inRange } from '@/utils/date'
import { formatMoney } from '@/utils/format'
import { newId } from '@/utils/id'
import { appendActivity } from './activity.service'
import { nowIso, readDb, respond, ServiceError, writeDb, type Database } from './db'
import { requireSession } from './session'

export interface ExpenseInput {
  description: string
  categoryId: ID
  amount: number
  paymentMethod: PaymentMethod
  date: string
  receiptName?: string
  receiptUrl?: string
  note?: string
}

export interface ExpensesQuery {
  range?: DateRange
  categoryId?: ID
  paymentMethod?: PaymentMethod
}

export interface ExpensesSummary {
  total: number
  count: number
}

function scoped(db: Database, query: ExpensesQuery): Expense[] {
  const { businessId, storeId } = requireSession()
  return db.expenses
    .filter((e) => e.businessId === businessId && e.storeId === storeId)
    .filter((e) => (query.range ? inRange(e.date, query.range) : true))
    .filter((e) => (query.categoryId ? e.categoryId === query.categoryId : true))
    .filter((e) => (query.paymentMethod ? e.paymentMethod === query.paymentMethod : true))
}

export async function listExpenses(query: ExpensesQuery = {}): Promise<ExpenseWithCategory[]> {
  const db = readDb()
  const names = new Map(db.expenseCategories.map((c) => [c.id, c.name]))
  const rows = scoped(db, query)
    .map((e) => ({ ...e, categoryName: names.get(e.categoryId) ?? 'Uncategorised' }))
    .sort((a, b) => b.date.localeCompare(a.date))
  return respond(rows)
}

export async function getExpense(id: ID): Promise<Expense | null> {
  const { businessId } = requireSession()
  return respond(readDb().expenses.find((e) => e.id === id && e.businessId === businessId) ?? null)
}

export async function getExpensesSummary(query: ExpensesQuery = {}): Promise<ExpensesSummary> {
  const rows = scoped(readDb(), query)
  return respond({ total: rows.reduce((sum, e) => sum + e.amount, 0), count: rows.length })
}

/** Internal: also used by the sample data loader. */
export function insertExpense(db: Database, businessId: ID, storeId: ID, userId: ID, input: ExpenseInput): Expense {
  const now = nowIso()
  const expense: Expense = { id: newId(), businessId, storeId, ...input, description: input.description.trim(), date: new Date(input.date).toISOString(), createdById: userId, createdAt: now, updatedAt: now }
  db.expenses.push(expense)
  return expense
}

export async function createExpense(input: ExpenseInput): Promise<Expense> {
  const { businessId, storeId, userId } = requireSession()
  return respond(
    writeDb((db) => {
      const expense = insertExpense(db, businessId, storeId, userId, input)
      appendActivity(db, { action: 'CREATE', resourceType: 'Expense', resourceId: expense.id, summary: `Recorded expense ${expense.description} (${formatMoney(expense.amount)})` })
      return expense
    }),
  )
}

export async function updateExpense(id: ID, patch: Partial<ExpenseInput>): Promise<Expense> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const expense = db.expenses.find((e) => e.id === id && e.businessId === businessId)
      if (!expense) throw new ServiceError('Expense not found.', 'not_found')
      Object.assign(expense, patch, { updatedAt: nowIso() })
      if (patch.date) expense.date = new Date(patch.date).toISOString()
      appendActivity(db, { action: 'UPDATE', resourceType: 'Expense', resourceId: id, summary: `Updated expense ${expense.description}` })
      return expense
    }),
  )
}

export async function deleteExpense(id: ID): Promise<void> {
  const { businessId } = requireSession()
  writeDb((db) => {
    const expense = db.expenses.find((e) => e.id === id && e.businessId === businessId)
    if (!expense) throw new ServiceError('Expense not found.', 'not_found')
    db.expenses = db.expenses.filter((e) => e.id !== id)
    appendActivity(db, { action: 'DELETE', resourceType: 'Expense', resourceId: id, summary: `Deleted expense ${expense.description}` })
  })
  return respond(undefined)
}

export async function listExpenseCategories(): Promise<ExpenseCategory[]> {
  const { businessId } = requireSession()
  return respond(readDb().expenseCategories.filter((c) => c.businessId === businessId))
}

export async function createExpenseCategory(name: string): Promise<ExpenseCategory> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const clean = name.trim()
      if (db.expenseCategories.some((c) => c.businessId === businessId && c.name.toLowerCase() === clean.toLowerCase())) throw new ServiceError('That category already exists.', 'conflict')
      const category: ExpenseCategory = { id: newId(), businessId, name: clean, builtIn: false, createdAt: nowIso() }
      db.expenseCategories.push(category)
      appendActivity(db, { action: 'CREATE', resourceType: 'Expense Category', resourceId: category.id, summary: `Added expense category ${clean}` })
      return category
    }),
  )
}

export async function updateExpenseCategory(id: ID, name: string): Promise<ExpenseCategory> {
  const { businessId } = requireSession()
  return respond(
    writeDb((db) => {
      const category = db.expenseCategories.find((c) => c.id === id && c.businessId === businessId)
      if (!category) throw new ServiceError('Category not found.', 'not_found')
      category.name = name.trim()
      appendActivity(db, { action: 'UPDATE', resourceType: 'Expense Category', resourceId: id, summary: `Renamed expense category to ${category.name}` })
      return category
    }),
  )
}

export async function deleteExpenseCategory(id: ID): Promise<void> {
  const { businessId } = requireSession()
  writeDb((db) => {
    const category = db.expenseCategories.find((c) => c.id === id && c.businessId === businessId)
    if (!category) throw new ServiceError('Category not found.', 'not_found')
    if (db.expenses.some((e) => e.categoryId === id)) throw new ServiceError('Expenses still use this category. Move them first.')
    db.expenseCategories = db.expenseCategories.filter((c) => c.id !== id)
    appendActivity(db, { action: 'DELETE', resourceType: 'Expense Category', resourceId: id, summary: `Deleted expense category ${category.name}` })
  })
  return respond(undefined)
}
