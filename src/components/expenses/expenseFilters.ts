import type { DateRange, ID, PaymentMethod } from '@/types'
import { addDays, dayKey, endOfDay, startOfDay } from '@/utils/date'
import { formatDate } from '@/utils/format'

export type DatePreset = 'today' | 'yesterday' | '7d' | '30d' | 'month' | 'custom' | 'all'

export interface DateFilter {
  preset: DatePreset
  /** yyyy-mm-dd, only for `custom`. */
  from?: string
  to?: string
}

export interface ExpenseFilters {
  date: DateFilter
  categoryId: ID | null
  paymentMethod: PaymentMethod | null
}

/** A new visit opens on today's spending, as one removable chip. */
export const DEFAULT_EXPENSE_FILTERS: ExpenseFilters = { date: { preset: 'today' }, categoryId: null, paymentMethod: null }
export const NO_EXPENSE_FILTERS: ExpenseFilters = { date: { preset: 'all' }, categoryId: null, paymentMethod: null }

export const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'month', label: 'This month' },
]

/** Local midnight for a yyyy-mm-dd value from a date input. */
export function parseDay(value: string): Date {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function resolveDateFilter(filter: DateFilter, now = new Date()): DateRange | undefined {
  const span = (from: Date, to: Date): DateRange => ({ from: startOfDay(from).toISOString(), to: endOfDay(to).toISOString() })
  switch (filter.preset) {
    case 'today': return span(now, now)
    case 'yesterday': return span(addDays(now, -1), addDays(now, -1))
    case '7d': return span(addDays(now, -6), now)
    case '30d': return span(addDays(now, -29), now)
    case 'month': return span(new Date(now.getFullYear(), now.getMonth(), 1), now)
    case 'custom': return filter.from && filter.to ? span(parseDay(filter.from), parseDay(filter.to)) : undefined
    default: return undefined
  }
}

/** Text for the chip and for the caption under Total Expenses. */
export function dateFilterLabel(filter: DateFilter, now = new Date()): string {
  switch (filter.preset) {
    case 'today': return formatDate(now)
    case 'yesterday': return formatDate(addDays(now, -1))
    case '7d': return 'Last 7 days'
    case '30d': return 'Last 30 days'
    case 'month': return now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
    case 'custom':
      if (!filter.from || !filter.to) return 'All time'
      return filter.from === filter.to ? formatDate(parseDay(filter.from)) : `${formatDate(parseDay(filter.from))} – ${formatDate(parseDay(filter.to))}`
    default: return 'All time'
  }
}

export const todayKey = () => dayKey(new Date())
