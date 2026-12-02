import { BarChart3 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EmptyState, ErrorState, MoneyText, SlideOver } from '@/components/shared'
import { Skeleton } from '@/components/ui/skeleton'
import { useCustomers } from '@/hooks/queries'
import type { CustomerWithStats } from '@/types'
import { firstName, formatMoney, formatPercent, plural } from '@/utils/format'

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })

function Figure({ label, caption, children }: { label: string; caption?: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-card-border bg-card p-4">
      <p className="text-[13px] text-muted-foreground">{label}</p>
      <p className="mt-1 break-words text-xl font-bold tracking-[-0.3px]">{children}</p>
      {caption && <p className="mt-0.5 text-xs text-muted-foreground">{caption}</p>}
    </div>
  )
}

function Heading({ children }: { children: ReactNode }) {
  return <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.6px] text-muted-foreground">{children}</h3>
}

/** Figures worked out from the customer list already on the page. Nothing new is fetched. */
export function CustomerInsights({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const query = useCustomers({ archived: false })
  const customers: CustomerWithStats[] = query.data ?? []
  const named = customers.filter((c) => !c.isWalkIn)
  const walkIn = customers.find((c) => c.isWalkIn)
  const buyers = named.filter((c) => c.visits > 0)
  const repeat = named.filter((c) => c.visits > 1)
  const namedSpend = named.reduce((sum, c) => sum + c.totalSpend, 0)
  const totalSpend = namedSpend + (walkIn?.totalSpend ?? 0)
  const owed = customers.reduce((sum, c) => sum + c.balanceOwed, 0)
  const owing = customers.filter((c) => c.balanceOwed > 0).length
  const top = [...buyers].sort((a, b) => b.totalSpend - a.totalSpend).slice(0, 5).map((c) => ({ name: c.name, short: firstName(c.name), spend: c.totalSpend }))

  const tagCounts = new Map<string, number>()
  named.forEach((c) => tagCounts.set(c.tag ?? 'No tag', (tagCounts.get(c.tag ?? 'No tag') ?? 0) + 1))
  const tags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1])

  return (
    <SlideOver open={open} onOpenChange={onOpenChange} title="Customer insights" description="Worked out from your active customers and every completed sale." wide>
      {query.isLoading ? (
        <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}</div>
      ) : query.error ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : named.length === 0 ? (
        <EmptyState icon={BarChart3} title="Nothing to chart yet" description="Add customers and record sales against them. Their spend, visits and balances will show up here." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Figure label="Spend by saved customers" caption={`${formatPercent(totalSpend ? (namedSpend / totalSpend) * 100 : 0, 0)} of all sales; the rest is walk-in`}><MoneyText value={namedSpend} compact /></Figure>
            <Figure label="Avg. per visit" caption={`${buyers.reduce((sum, c) => sum + c.visits, 0)} visits recorded`}>
              <MoneyText value={buyers.length ? namedSpend / buyers.reduce((sum, c) => sum + c.visits, 0) : 0} compact />
            </Figure>
            <Figure label="Came back" caption={`${repeat.length} of ${plural(named.length, 'customer')} bought more than once`}>{formatPercent(named.length ? (repeat.length / named.length) * 100 : 0, 0)}</Figure>
            <Figure label="Owed to you" caption={owing ? `${plural(owing, 'customer')} with a balance` : 'Nobody owes a balance'}><MoneyText value={owed} compact /></Figure>
          </div>

          <section>
            <Heading>Top spenders</Heading>
            {top.length === 0 ? (
              <p className="rounded-xl border border-card-border bg-card p-4 text-sm text-muted-foreground">No saved customer has bought yet.</p>
            ) : (
              <div className="rounded-xl border border-card-border bg-card p-3 pr-4" style={{ height: 56 + top.length * 40 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={top} layout="vertical" margin={{ top: 4, right: 8, bottom: 0, left: 0 }} barCategoryGap={10}>
                    <CartesianGrid stroke="hsl(var(--border))" horizontal={false} />
                    <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(v: number) => `₦${compact.format(v)}`} />
                    <YAxis type="category" dataKey="short" width={84} tickLine={false} axisLine={false} tick={{ fontSize: 13, fill: 'hsl(var(--foreground))' }} />
                    <Tooltip
                      cursor={{ fill: 'hsl(var(--muted) / 0.5)' }}
                      contentStyle={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--card-border))', borderRadius: 10, fontSize: 13, color: 'hsl(var(--foreground))' }}
                      labelFormatter={(_, payload) => String(payload?.[0]?.payload?.name ?? '')}
                      formatter={(value) => [formatMoney(Number(value)), 'Total spend']}
                    />
                    <Bar dataKey="spend" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} maxBarSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          <section>
            <Heading>Customers by tag</Heading>
            <ul className="space-y-2.5 rounded-xl border border-card-border bg-card p-4">
              {tags.map(([tag, count]) => (
                <li key={tag}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{tag}</span>
                    <span className="tabular text-muted-foreground">{count} · {formatPercent((count / named.length) * 100, 0)}</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(count / named.length) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </SlideOver>
  )
}
