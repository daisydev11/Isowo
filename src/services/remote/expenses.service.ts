import type { Expense, ExpenseCategory, ExpenseWithCategory, ID } from '@/types'
import { dayKey } from '@/utils/date'
import { newId } from '@/utils/id'
import { ServiceError } from '../errors'
import type { ExpenseInput, ExpensesQuery, ExpensesSummary } from '../local/expenses.service'
import { ctx } from './context'
import { db, defined, patchValue, rpc, run, runOne } from './core'
import { deleteFile, saveFileField, signedUrls } from './files'
import { toExpense, toExpenseCategory, toExpenseWithCategory } from './mappers'
import type { ExpenseCategoryRow, ExpenseRow, N } from './rows'

const SELECT = '*, expense_categories(name)'

export async function listExpenses(query: ExpensesQuery = {}): Promise<ExpenseWithCategory[]> {
  const { businessId, storeId } = await ctx()
  let q = db().from('expenses').select(SELECT).eq('business_id', businessId).eq('store_id', storeId).order('expense_date', { ascending: false }).order('created_at', { ascending: false })
  if (query.range) q = q.gte('expense_date', dayKey(query.range.from)).lte('expense_date', dayKey(query.range.to))
  if (query.categoryId) q = q.eq('category_id', query.categoryId)
  if (query.paymentMethod) q = q.eq('payment_method', query.paymentMethod)
  const rows = await run<ExpenseRow[]>(q)
  const urls = await signedUrls('receipts', rows.map((r) => r.receipt_path))
  return rows.map((r) => toExpenseWithCategory(r, r.receipt_path ? urls.get(r.receipt_path) : undefined))
}

async function fetchRow(id: ID): Promise<ExpenseRow | null> {
  const { businessId } = await ctx()
  return run<ExpenseRow | null>(db().from('expenses').select(SELECT).eq('business_id', businessId).eq('id', id).maybeSingle())
}

async function withReceipt(row: ExpenseRow): Promise<Expense> {
  const urls = await signedUrls('receipts', [row.receipt_path])
  return toExpense(row, row.receipt_path ? urls.get(row.receipt_path) : undefined)
}

export async function getExpense(id: ID): Promise<Expense | null> {
  const row = await fetchRow(id)
  return row ? withReceipt(row) : null
}

export async function getExpensesSummary(query: ExpensesQuery = {}): Promise<ExpensesSummary> {
  const { businessId, storeId } = await ctx()
  const s = await rpc<{ total: N; count: number }>('get_expenses_summary', {
    p_business_id: businessId, p_store_id: storeId, p_from: query.range ? dayKey(query.range.from) : null, p_to: query.range ? dayKey(query.range.to) : null,
    p_category_id: query.categoryId ?? null, p_payment_method: query.paymentMethod ?? null,
  })
  return { total: Number(s.total), count: s.count }
}

const columns = (input: Partial<ExpenseInput>) => defined({
  description: input.description?.trim(), category_id: input.categoryId, amount: input.amount, payment_method: input.paymentMethod,
  expense_date: input.date ? dayKey(input.date) : undefined, note: patchValue(input.note),
})

export async function createExpense(input: ExpenseInput): Promise<Expense> {
  const { businessId, storeId } = await ctx()
  const id = newId()
  const receipt_path = await saveFileField('receipts', businessId, id, input.receiptUrl, null)
  try {
    const row = await run<ExpenseRow>(db().from('expenses').insert({ ...columns(input), id, business_id: businessId, store_id: storeId, receipt_path, receipt_name: receipt_path ? input.receiptName ?? 'Receipt' : null }).select(SELECT).single())
    return await withReceipt(row)
  } catch (error) {
    await deleteFile('receipts', receipt_path)
    throw error
  }
}

export async function updateExpense(id: ID, patch: Partial<ExpenseInput>): Promise<Expense> {
  const { businessId } = await ctx()
  const current = await fetchRow(id)
  if (!current) throw new ServiceError('Expense not found.', 'not_found')
  const changes: Record<string, unknown> = columns(patch)
  if ('receiptUrl' in patch) {
    changes.receipt_path = await saveFileField('receipts', businessId, id, patch.receiptUrl, current.receipt_path)
    changes.receipt_name = changes.receipt_path ? patch.receiptName ?? current.receipt_name ?? 'Receipt' : null
  }
  const row = await runOne<ExpenseRow>(db().from('expenses').update(changes).eq('id', id).select(SELECT).maybeSingle(), 'Expense not found.')
  return withReceipt(row)
}

export async function deleteExpense(id: ID): Promise<void> {
  const { businessId } = await ctx()
  const row = await runOne<{ receipt_path: string | null }>(db().from('expenses').delete().eq('business_id', businessId).eq('id', id).select('receipt_path').maybeSingle(), 'Expense not found.')
  await deleteFile('receipts', row.receipt_path)
}

export async function listExpenseCategories(): Promise<ExpenseCategory[]> {
  const { businessId } = await ctx()
  return (await run<ExpenseCategoryRow[]>(db().from('expense_categories').select('*').eq('business_id', businessId).order('created_at'))).map(toExpenseCategory)
}

export async function createExpenseCategory(name: string): Promise<ExpenseCategory> {
  const { businessId } = await ctx()
  return toExpenseCategory(await run<ExpenseCategoryRow>(db().from('expense_categories').insert({ business_id: businessId, name: name.trim() }).select('*').single()))
}

export async function updateExpenseCategory(id: ID, name: string): Promise<ExpenseCategory> {
  const { businessId } = await ctx()
  return toExpenseCategory(await runOne<ExpenseCategoryRow>(db().from('expense_categories').update({ name: name.trim() }).eq('business_id', businessId).eq('id', id).select('*').maybeSingle(), 'Category not found.'))
}

export async function deleteExpenseCategory(id: ID): Promise<void> {
  const { businessId } = await ctx()
  try {
    await runOne<{ id: string }>(db().from('expense_categories').delete().eq('business_id', businessId).eq('id', id).select('id').maybeSingle(), 'Category not found.')
  } catch (error) {
    if (error instanceof ServiceError && error.code === 'conflict') throw new ServiceError('Expenses still use this category. Move them first.', 'conflict')
    throw error
  }
}
