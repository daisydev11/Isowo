import { CalendarDays, LineChart } from 'lucide-react'
import { useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card } from '@/components/ui/card'
import { useMoneyMask } from '@/hooks/useMoneyMask'
import type { TrendPoint } from '@/types'
import { cn } from '@/utils/cn'
import { formatMoney } from '@/utils/format'

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })

function TrendChart({ data, hidden }: { data: TrendPoint[]; hidden: boolean }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.28} />
            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="hsl(var(--border))" vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={28} tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} />
        <YAxis width={52} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(v: number) => (hidden ? '••' : `₦${compact.format(v)}`)} />
        <Tooltip
          cursor={{ stroke: 'hsl(var(--input))', strokeDasharray: '3 3' }}
          contentStyle={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--card-border))', borderRadius: 10, fontSize: 13, color: 'hsl(var(--foreground))' }}
          formatter={(value) => [hidden ? '••••••' : formatMoney(Number(value)), 'Sales']}
        />
        <Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#trend-fill)" activeDot={{ r: 4 }} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

/** Calendar view: one square per day, darker for busier days. */
function TrendCalendar({ data, hidden }: { data: TrendPoint[]; hidden: boolean }) {
  const max = Math.max(...data.map((d) => d.revenue), 1)
  return (
    <ul className="scrollbar-thin grid max-h-full grid-cols-7 gap-1.5 overflow-y-auto">
      {data.slice(-42).map((day) => (
        <li
          key={day.date}
          title={`${day.label}: ${hidden ? 'hidden' : formatMoney(day.revenue)} · ${day.transactions} sales`}
          className="flex aspect-square min-h-9 flex-col items-center justify-center rounded-lg border border-card-border text-[11px]"
          style={{ backgroundColor: day.revenue > 0 ? `hsl(var(--primary) / ${0.1 + (day.revenue / max) * 0.5})` : undefined }}
        >
          <span className="font-semibold">{day.label.split(' ')[0]}</span>
          <span className="text-muted-foreground">{day.label.split(' ')[1]}</span>
        </li>
      ))}
    </ul>
  )
}

export function SalesTrendsCard({ data, periodLabel }: { data: TrendPoint[]; periodLabel: string }) {
  const [view, setView] = useState<'chart' | 'calendar'>('chart')
  const { hidden } = useMoneyMask()
  const toggle = (value: 'chart' | 'calendar', label: string, Icon: typeof LineChart) => (
    <button type="button" aria-label={label} aria-pressed={view === value} onClick={() => setView(value)} className={cn('flex size-9 items-center justify-center rounded-lg transition-colors hover:bg-muted', view === value && 'bg-muted')}>
      <Icon className="size-[18px]" />
    </button>
  )
  return (
    <Card className="flex min-h-[340px] flex-col p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Sales Trends ({periodLabel})</h2>
        <div className="flex gap-1">{toggle('chart', 'Chart view', LineChart)}{toggle('calendar', 'Calendar view', CalendarDays)}</div>
      </div>
      {data.length === 0 ? (
        <p className="flex flex-1 items-center justify-center text-[15px] text-muted-foreground">No sales data available</p>
      ) : (
        <div className="mt-4 h-[260px] min-w-0">{view === 'chart' ? <TrendChart data={data} hidden={hidden} /> : <TrendCalendar data={data} hidden={hidden} />}</div>
      )}
    </Card>
  )
}
