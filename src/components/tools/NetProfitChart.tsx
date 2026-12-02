import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMoney } from '@/utils/format'

export interface ProfitPoint {
  key: string
  label: string
  net: number
}

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
const axisTick = { fontSize: 12, fill: 'hsl(var(--muted-foreground))' }

/** One series: net profit per day or month. Loss bars sit below the zero line in a lighter tint. */
export function NetProfitChart({ data }: { data: ProfitPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="22%">
        <CartesianGrid stroke="hsl(var(--border))" vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} tick={axisTick} />
        <YAxis width={56} tickLine={false} axisLine={false} tick={axisTick} tickFormatter={(v: number) => `${v < 0 ? '-' : ''}₦${compact.format(Math.abs(v))}`} />
        <ReferenceLine y={0} stroke="hsl(var(--input))" />
        <Tooltip
          cursor={{ fill: 'hsl(var(--muted) / 0.6)' }}
          contentStyle={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--card-border))', borderRadius: 10, fontSize: 13, color: 'hsl(var(--foreground))' }}
          itemStyle={{ color: 'hsl(var(--foreground))' }}
          formatter={(value) => [formatMoney(Number(value)), Number(value) < 0 ? 'Net loss' : 'Net profit']}
        />
        <Bar dataKey="net" radius={[4, 4, 0, 0]} maxBarSize={28} fill="hsl(var(--primary))">
          {data.map((point) => <Cell key={point.key} fillOpacity={point.net < 0 ? 0.45 : 1} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
