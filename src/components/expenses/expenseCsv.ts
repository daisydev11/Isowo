import { PAYMENT_METHOD_LABELS, type ExpenseWithCategory, type PaymentMethod } from '@/types'
import { dayKey } from '@/utils/date'
import { toCsv } from '@/utils/csv'

export const EXPENSE_CSV_HEADERS = ['Date', 'Description', 'Category', 'Payment Method', 'Amount', 'Note']

export function expensesToCsv(rows: ExpenseWithCategory[]): string {
  return toCsv(EXPENSE_CSV_HEADERS, rows.map((e) => [dayKey(e.date), e.description, e.categoryName, PAYMENT_METHOD_LABELS[e.paymentMethod], e.amount, e.note ?? '']))
}

export function expenseTemplateCsv(): string {
  return toCsv(EXPENSE_CSV_HEADERS, [[dayKey(new Date()), 'Generator fuel', 'Fuel and power', 'Cash', 15000, 'Two jerrycans']])
}

/** Splits CSV text into rows of cells. Handles quoted cells, doubled quotes and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const source = text.replace(/^﻿/, '')
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') { cell += '"'; i++ }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && source[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  if (cell !== '' || row.length > 0) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

export interface ImportedExpense {
  date: string
  description: string
  category: string
  paymentMethod: PaymentMethod
  amount: number
  note?: string
}

export interface ExpenseImportResult {
  rows: ImportedExpense[]
  /** Human-readable reasons, one per skipped line. */
  skipped: string[]
}

function methodFromText(text: string): PaymentMethod {
  const clean = text.trim().toLowerCase()
  const match = (Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).find((key) => key === clean || PAYMENT_METHOD_LABELS[key].toLowerCase() === clean)
  if (match) return match
  if (clean.includes('transfer')) return 'transfer'
  if (clean.includes('pos')) return 'pos'
  if (clean.includes('card')) return 'card'
  return 'cash'
}

/** Reads the template's columns by header name, so column order does not matter. */
export function readExpenseCsv(text: string): ExpenseImportResult {
  const [header, ...lines] = parseCsv(text)
  if (!header) return { rows: [], skipped: ['The file is empty.'] }
  const index = (name: string) => header.findIndex((h) => h.trim().toLowerCase() === name)
  const col = { date: index('date'), description: index('description'), category: index('category'), method: index('payment method'), amount: index('amount'), note: index('note') }
  if (col.description < 0 || col.amount < 0) return { rows: [], skipped: ['The file needs at least Description and Amount columns.'] }
  const rows: ImportedExpense[] = []
  const skipped: string[] = []
  lines.forEach((line, i) => {
    const description = (line[col.description] ?? '').replace(/^'/, '').trim()
    const amount = Number((line[col.amount] ?? '').replace(/[₦,\s]/g, ''))
    const rawDate = col.date >= 0 ? (line[col.date] ?? '').trim() : ''
    const date = rawDate ? new Date(rawDate) : new Date()
    if (!description) return skipped.push(`Line ${i + 2}: no description`)
    if (!Number.isFinite(amount) || amount <= 0) return skipped.push(`Line ${i + 2}: amount is not a number above zero`)
    if (Number.isNaN(date.getTime())) return skipped.push(`Line ${i + 2}: date not understood`)
    rows.push({
      date: dayKey(date), description, amount,
      category: (col.category >= 0 ? line[col.category] ?? '' : '').trim() || 'Other',
      paymentMethod: methodFromText(col.method >= 0 ? line[col.method] ?? '' : ''),
      note: col.note >= 0 ? (line[col.note] ?? '').trim() || undefined : undefined,
    })
  })
  return { rows, skipped }
}
