import { CalendarRange } from 'lucide-react'
import { useEffect, useState } from 'react'
import { FormField } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { PAYMENT_METHOD_LABELS, type ExpenseCategory, type PaymentMethod } from '@/types'
import { DATE_PRESETS, dateFilterLabel, todayKey, type DateFilter, type DatePreset, type ExpenseFilters } from './expenseFilters'
import { FilterSubmenu } from './FilterSubmenu'

export interface ExpenseFiltersMenuProps {
  filters: ExpenseFilters
  onChange: (filters: ExpenseFilters) => void
  categories: ExpenseCategory[]
  onCustomRange: () => void
}

/** Contents of the Filters dropdown on the Expenses page. */
export function ExpenseFiltersMenu({ filters, onChange, categories, onCustomRange }: ExpenseFiltersMenuProps) {
  const category = categories.find((c) => c.id === filters.categoryId)
  return (
    <>
      <FilterSubmenu
        label="Date"
        current={filters.date.preset === 'all' ? 'All time' : dateFilterLabel(filters.date)}
        options={DATE_PRESETS}
        value={filters.date.preset}
        onChange={(value) => onChange({ ...filters, date: { preset: (value as DatePreset | null) ?? 'all' } })}
        footer={
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onCustomRange}><CalendarRange /> Custom range…</DropdownMenuItem>
          </>
        }
      />
      <FilterSubmenu
        label="Category"
        current={category?.name}
        options={categories.map((c) => ({ value: c.id, label: c.name }))}
        value={filters.categoryId}
        onChange={(value) => onChange({ ...filters, categoryId: value })}
      />
      <FilterSubmenu
        label="Payment method"
        current={filters.paymentMethod ? PAYMENT_METHOD_LABELS[filters.paymentMethod] : undefined}
        options={(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).filter((m) => m !== 'credit').map((m) => ({ value: m, label: PAYMENT_METHOD_LABELS[m] }))}
        value={filters.paymentMethod}
        onChange={(value) => onChange({ ...filters, paymentMethod: value as PaymentMethod | null })}
      />
    </>
  )
}

export interface DateRangeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  value: DateFilter
  onApply: (filter: DateFilter) => void
}

/** Two date fields for a custom range. Shared by Expenses and the Activity Log. */
export function DateRangeDialog({ open, onOpenChange, value, onApply }: DateRangeDialogProps) {
  const [from, setFrom] = useState(todayKey())
  const [to, setTo] = useState(todayKey())
  const [tried, setTried] = useState(false)

  useEffect(() => {
    if (!open) return
    setFrom(value.preset === 'custom' && value.from ? value.from : todayKey())
    setTo(value.preset === 'custom' && value.to ? value.to : todayKey())
    setTried(false)
  }, [open, value])

  const error = !from || !to ? 'Choose both dates.' : from > to ? 'The start date must be on or before the end date.' : null
  const apply = () => {
    setTried(true)
    if (error) return document.getElementById(!from ? 'range-from' : 'range-to')?.focus()
    onApply({ preset: 'custom', from, to })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Custom date range</DialogTitle>
          <DialogDescription>Show only records between these two days.</DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => { event.preventDefault(); apply() }} noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="From" htmlFor="range-from">
              <Input id="range-from" type="date" placeholder="yyyy-mm-dd" max={todayKey()} value={from} invalid={tried && Boolean(error)} onChange={(e) => setFrom(e.target.value)} />
            </FormField>
            <FormField label="To" htmlFor="range-to">
              <Input id="range-to" type="date" placeholder="yyyy-mm-dd" max={todayKey()} value={to} invalid={tried && Boolean(error)} onChange={(e) => setTo(e.target.value)} />
            </FormField>
          </div>
          {tried && error && <p role="alert" className="mt-2 text-[13px] font-medium text-destructive dark:text-red-300">{error}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">Apply range</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
