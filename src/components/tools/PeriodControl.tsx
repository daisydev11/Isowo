import { useMemo, useState } from 'react'
import { SegmentedControl } from '@/components/ui/segmented'
import type { DateRange, PeriodKey } from '@/types'
import { resolvePeriod } from '@/utils/date'
import { formatDate, formatDayMonth } from '@/utils/format'

export type ToolPeriod = Exclude<PeriodKey, 'custom' | 'today'>

const OPTIONS: { value: ToolPeriod; label: string }[] = [
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
  { value: 'all', label: 'All time' },
]

export const PERIOD_NAMES: Record<ToolPeriod, string> = { '7d': 'Last 7 days', '30d': 'Last 30 days', month: 'This month', year: 'This year', all: 'All time' }

/** Period state for a report: the chosen chip, its date range and a line of text for the subtitle. */
export function usePeriod(initial: ToolPeriod = '30d') {
  const [period, setPeriod] = useState<ToolPeriod>(initial)
  const range: DateRange = useMemo(() => resolvePeriod(period).range, [period])
  const text = period === 'all' ? 'Everything recorded so far' : `${formatDayMonth(range.from)} to ${formatDate(range.to)}`
  return { period, setPeriod, range, text, name: PERIOD_NAMES[period] }
}

export function PeriodControl({ value, onChange }: { value: ToolPeriod; onChange: (value: ToolPeriod) => void }) {
  return (
    <div className="scrollbar-thin max-w-full overflow-x-auto">
      <SegmentedControl aria-label="Period" value={value} onValueChange={onChange} options={OPTIONS} className="h-10 items-center" />
    </div>
  )
}
