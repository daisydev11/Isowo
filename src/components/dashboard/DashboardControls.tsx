import { CalendarDays, Eye, EyeOff, ShoppingCart } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FormField } from '@/components/shared/FormField'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { SegmentedControl } from '@/components/ui/segmented'
import { useMoneyMask } from '@/hooks/useMoneyMask'
import { paths } from '@/navigation/paths'
import type { DateRange, PeriodKey } from '@/types'
import { dayKey, endOfDay, startOfDay } from '@/utils/date'

const PERIODS: { value: PeriodKey; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
  { value: 'all', label: 'All time' },
]

export interface DashboardControlsProps {
  period: PeriodKey
  custom: DateRange | undefined
  onPeriodChange: (period: PeriodKey, custom?: DateRange) => void
}

/** Show/Hide, the period chips, the Custom date button and New sale. */
export function DashboardControls({ period, custom, onPeriodChange }: DashboardControlsProps) {
  const { hidden, toggle } = useMoneyMask()
  const [open, setOpen] = useState(false)
  const [from, setFrom] = useState(dayKey(custom?.from ?? new Date()))
  const [to, setTo] = useState(dayKey(custom?.to ?? new Date()))
  const invalid = !from || !to || from > to

  const apply = () => {
    if (invalid) return
    onPeriodChange('custom', { from: startOfDay(new Date(`${from}T00:00`)).toISOString(), to: endOfDay(new Date(`${to}T00:00`)).toISOString() })
    setOpen(false)
  }

  return (
    <>
      <Button variant="outline" onClick={toggle} aria-pressed={!hidden} aria-label={hidden ? 'Show amounts' : 'Hide amounts'}>
        {hidden ? <EyeOff /> : <Eye />} {hidden ? 'Show' : 'Hide'}
      </Button>
      <div className="scrollbar-thin max-w-full overflow-x-auto">
        <SegmentedControl aria-label="Period" value={period === 'custom' ? ('' as PeriodKey) : period} onValueChange={(next) => onPeriodChange(next)} options={PERIODS} className="h-10 items-center" />
      </div>
      <Button variant="outline" onClick={() => setOpen(true)} className={period === 'custom' ? 'border-primary/40 bg-primary-soft text-primary' : undefined}>
        <CalendarDays /> Custom
      </Button>
      <Button asChild><Link to={paths.newSale}><ShoppingCart /> New sale</Link></Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Custom dates</DialogTitle>
            <DialogDescription>Pick the first and last day to show on the dashboard.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="From" htmlFor="dash-from">
              <Input id="dash-from" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
            </FormField>
            <FormField label="To" htmlFor="dash-to" error={from && to && from > to ? 'Must be on or after the first day' : null}>
              <Input id="dash-to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
            </FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={apply} faded={invalid}>Apply dates</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
