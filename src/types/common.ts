export type ID = string
/** ISO 8601 timestamp string. */
export type ISODate = string

export interface DateRange {
  from: ISODate
  to: ISODate
}

export type PeriodKey = 'today' | '7d' | '30d' | 'month' | 'year' | 'all' | 'custom'

export type PaymentMethod = 'cash' | 'transfer' | 'card' | 'pos' | 'credit'

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash',
  transfer: 'Bank transfer',
  card: 'Card',
  pos: 'POS terminal',
  credit: 'On credit',
}

export type SortDirection = 'asc' | 'desc'

export interface SortState {
  key: string
  direction: SortDirection
}
