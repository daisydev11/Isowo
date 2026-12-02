import { PAYMENT_STATUS_LABELS } from '@/components/sales/cart'
import type { FilterChip } from '@/components/shared'
import { DropdownMenuCheckboxItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { inputClass } from '@/components/ui/input'
import { PAYMENT_METHOD_LABELS, type DateRange, type PaymentMethod, type PaymentStatus, type Sale } from '@/types'
import { cn } from '@/utils/cn'
import { endOfDay, inRange, resolvePeriod, startOfDay } from '@/utils/date'
import { formatDate } from '@/utils/format'

export type TxPeriod = 'all' | 'today' | '7d' | '30d' | 'month' | 'custom'

export interface TxFilters {
  period: TxPeriod
  /** yyyy-mm-dd, used when period is custom. */
  from: string
  to: string
  method: PaymentMethod | null
  status: PaymentStatus | null
  staffId: string | null
}

export const NO_FILTERS: TxFilters = { period: 'all', from: '', to: '', method: null, status: null, staffId: null }

const PERIODS: { value: TxPeriod; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'month', label: 'This month' },
]
const METHODS: PaymentMethod[] = ['cash', 'transfer', 'card', 'pos']
const STATUSES: PaymentStatus[] = ['paid', 'partial', 'unpaid']

function rangeFor(filters: TxFilters): DateRange | null {
  if (filters.period === 'all') return null
  if (filters.period !== 'custom') return resolvePeriod(filters.period).range
  if (!filters.from && !filters.to) return null
  const from = filters.from ? startOfDay(new Date(`${filters.from}T00:00`)) : new Date(2000, 0, 1)
  const to = filters.to ? endOfDay(new Date(`${filters.to}T00:00`)) : endOfDay(new Date())
  return { from: from.toISOString(), to: to.toISOString() }
}

export function applyFilters(sales: Sale[], filters: TxFilters): Sale[] {
  const range = rangeFor(filters)
  return sales.filter((s) => {
    if (range && !inRange(s.createdAt, range)) return false
    if (filters.method && !s.payments.some((p) => p.method === filters.method)) return false
    if (filters.status && s.paymentStatus !== filters.status) return false
    if (filters.staffId && s.billedById !== filters.staffId) return false
    return true
  })
}

/** Everyone who has billed a sale, for the staff filter. */
export function staffIn(sales: Sale[]): { id: string; name: string }[] {
  const seen = new Map<string, string>()
  sales.forEach((s) => seen.set(s.billedById, s.billedByName))
  return [...seen].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))
}

export function filterChips(filters: TxFilters, staff: { id: string; name: string }[], set: (next: TxFilters) => void): FilterChip[] {
  const chips: FilterChip[] = []
  const range = rangeFor(filters)
  if (range) {
    const preset = PERIODS.find((p) => p.value === filters.period)?.label
    const custom = [filters.from && `from ${formatDate(range.from)}`, filters.to && `to ${formatDate(range.to)}`].filter(Boolean).join(' ')
    chips.push({ id: 'period', label: preset ?? `Dates ${custom}`, onRemove: () => set({ ...filters, period: 'all', from: '', to: '' }) })
  }
  if (filters.method) chips.push({ id: 'method', label: PAYMENT_METHOD_LABELS[filters.method], onRemove: () => set({ ...filters, method: null }) })
  if (filters.status) chips.push({ id: 'status', label: PAYMENT_STATUS_LABELS[filters.status], onRemove: () => set({ ...filters, status: null }) })
  if (filters.staffId) chips.push({ id: 'staff', label: `Billed by ${staff.find((s) => s.id === filters.staffId)?.name ?? 'staff'}`, onRemove: () => set({ ...filters, staffId: null }) })
  return chips
}

/** Contents of the Filters dropdown on Transactions. Items keep the menu open so several can be set in one go. */
export function TransactionFilterMenu({ filters, onChange, staff }: { filters: TxFilters; onChange: (next: TxFilters) => void; staff: { id: string; name: string }[] }) {
  const dateField = (key: 'from' | 'to', label: string) => (
    <label className="block text-xs font-medium text-muted-foreground">
      {label}
      <input
        type="date"
        value={filters[key]}
        max={key === 'from' && filters.to ? filters.to : undefined}
        min={key === 'to' && filters.from ? filters.from : undefined}
        onKeyDown={(e) => e.stopPropagation()}
        onChange={(e) => onChange({ ...filters, period: 'custom', [key]: e.target.value })}
        className={cn(inputClass(), 'mt-1 h-9 px-2 text-sm')}
      />
    </label>
  )
  return (
    <div className="scrollbar-thin max-h-[min(70vh,520px)] overflow-y-auto">
      <DropdownMenuLabel>Date range</DropdownMenuLabel>
      {PERIODS.map((p) => (
        <DropdownMenuCheckboxItem key={p.value} checked={filters.period === p.value} onSelect={(e) => e.preventDefault()} onCheckedChange={(on) => onChange({ ...filters, period: on ? p.value : 'all', from: '', to: '' })}>
          {p.label}
        </DropdownMenuCheckboxItem>
      ))}
      <div className="grid grid-cols-2 gap-2 px-2.5 pb-2 pt-1">
        {dateField('from', 'From')}
        {dateField('to', 'To')}
      </div>
      <DropdownMenuSeparator />
      <DropdownMenuLabel>Payment method</DropdownMenuLabel>
      {METHODS.map((m) => (
        <DropdownMenuCheckboxItem key={m} checked={filters.method === m} onSelect={(e) => e.preventDefault()} onCheckedChange={(on) => onChange({ ...filters, method: on ? m : null })}>
          {PAYMENT_METHOD_LABELS[m]}
        </DropdownMenuCheckboxItem>
      ))}
      <DropdownMenuSeparator />
      <DropdownMenuLabel>Payment status</DropdownMenuLabel>
      {STATUSES.map((s) => (
        <DropdownMenuCheckboxItem key={s} checked={filters.status === s} onSelect={(e) => e.preventDefault()} onCheckedChange={(on) => onChange({ ...filters, status: on ? s : null })}>
          {PAYMENT_STATUS_LABELS[s]}
        </DropdownMenuCheckboxItem>
      ))}
      {staff.length > 0 && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Billed by</DropdownMenuLabel>
          {staff.map((s) => (
            <DropdownMenuCheckboxItem key={s.id} checked={filters.staffId === s.id} onSelect={(e) => e.preventDefault()} onCheckedChange={(on) => onChange({ ...filters, staffId: on ? s.id : null })}>
              {s.name}
            </DropdownMenuCheckboxItem>
          ))}
        </>
      )}
    </div>
  )
}
