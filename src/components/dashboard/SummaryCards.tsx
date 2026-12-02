import { Package, PackagePlus, ShoppingCart, TriangleAlert, UserCog, UserPlus, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { MoneyText } from '@/components/shared/MoneyText'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { paths } from '@/navigation/paths'
import type { DashboardSummary } from '@/types'

function CardHead({ title, icon, link }: { title: string; icon?: ReactNode; link?: { label: string; to: string } }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-base font-semibold">{icon}{title}</h2>
      {link && <Link to={link.to} className="text-[13px] font-medium text-primary hover:underline">{link.label}</Link>}
    </div>
  )
}

export function RevenueMixCard({ mix, size }: { mix: DashboardSummary['revenueMix']; size: DashboardSummary['businessSize'] }) {
  const rows = [
    { label: 'Services', amount: mix.services, pct: mix.servicesPct, dot: 'bg-primary' },
    { label: 'Products', amount: mix.products, pct: mix.productsPct, dot: 'bg-muted-foreground/40' },
  ]
  const sizeRows = [
    { label: 'Customers', icon: Users, value: size.customers, note: null },
    { label: 'Staff', icon: UserCog, value: size.staff, note: null },
    { label: 'Catalogue', icon: Package, value: size.catalogue, note: `(${size.products} products, ${size.services} services)` },
  ]
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold">Revenue mix</h2>
      <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-muted" role="img" aria-label={`Services ${mix.servicesPct}%, products ${mix.productsPct}%`}>
        <div className="bg-primary transition-[width] duration-300" style={{ width: `${mix.servicesPct}%` }} />
        <div className="bg-muted-foreground/40 transition-[width] duration-300" style={{ width: `${mix.productsPct}%` }} />
      </div>
      <ul className="mt-4 space-y-2.5">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center justify-between gap-3 text-[15px]">
            <span className="flex items-center gap-2.5"><span className={`size-2.5 rounded-full ${row.dot}`} /> {row.label}</span>
            <span className="text-[13px] text-muted-foreground"><MoneyText value={row.amount} maskable compact className="font-medium text-foreground" /> <span className="tabular">{row.pct}%</span></span>
          </li>
        ))}
      </ul>
      <h3 className="mt-5 border-t border-border pt-4 text-[15px] font-semibold">Business size</h3>
      <ul className="mt-3 space-y-2.5">
        {sizeRows.map((row) => (
          <li key={row.label} className="flex items-center justify-between gap-3 text-[15px]">
            <span className="flex items-center gap-2.5"><row.icon className="size-4 text-muted-foreground" /> {row.label}</span>
            <span className="tabular text-right font-medium">{row.value} {row.note && <span className="text-[13px] font-normal text-muted-foreground">{row.note}</span>}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

export function StockAlertsCard({ alerts }: { alerts: DashboardSummary['stockAlerts'] }) {
  const total = alerts.out + alerts.low
  return (
    <Card className="flex flex-col p-5">
      <CardHead title="Stock alerts" icon={<TriangleAlert className="size-[18px] text-warning" />} link={total > 0 ? { label: `All ${total}`, to: paths.inventory } : undefined} />
      <div className="mt-3 flex gap-2">
        <Badge variant="danger" shape="pill" className="tabular">{alerts.out} out</Badge>
        <Badge variant="neutral" shape="pill" className="tabular">{alerts.low} low</Badge>
      </div>
      {total === 0 ? (
        <p className="py-6 text-center text-[15px] text-muted-foreground">Nothing is running low</p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {alerts.items.slice(0, 4).map((item) => (
            <li key={`${item.productId}-${item.variantId ?? ''}`} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-medium">{item.name}</span>
                <span className="tabular block text-[13px] text-muted-foreground">Reorder {item.reorderLevel}</span>
              </span>
              <Badge variant={item.level === 'out' ? 'danger' : 'neutral'} shape="pill" className="tabular shrink-0">{item.left} left</Badge>
            </li>
          ))}
        </ul>
      )}
      <Button asChild variant="outline" className="mt-auto w-full"><Link to={paths.inventory}><PackagePlus /> Restock inventory</Link></Button>
    </Card>
  )
}

export function TopItemsCard({ items }: { items: DashboardSummary['topItems'] }) {
  return (
    <Card className="flex flex-col p-5">
      <CardHead title="Top items" link={{ label: 'Report', to: paths.transactions }} />
      {items.length === 0 ? (
        <>
          <p className="py-5 text-center text-[15px] text-muted-foreground">No sales data yet</p>
          <Button asChild variant="outline" className="w-full"><Link to={paths.newSale}><ShoppingCart /> New sale</Link></Button>
        </>
      ) : (
        <ol className="mt-2 divide-y divide-border">
          {items.map((item, index) => (
            <li key={item.productId} className="flex items-center justify-between gap-3 py-2.5 text-[15px]">
              <span className="flex min-w-0 items-center gap-2.5"><span className="tabular w-4 text-[13px] text-muted-foreground">{index + 1}</span><span className="truncate font-medium">{item.name}</span></span>
              <span className="shrink-0 text-right"><MoneyText value={item.revenue} maskable compact className="font-semibold" /><span className="tabular block text-[13px] text-muted-foreground">{item.quantity} sold</span></span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}

export function TopCustomersCard({ customers }: { customers: DashboardSummary['topCustomers'] }) {
  return (
    <Card className="flex flex-col p-5">
      <CardHead title="Top customers" link={{ label: 'All customers', to: paths.customers }} />
      {customers.length === 0 ? (
        <>
          <p className="py-5 text-center text-[15px] text-muted-foreground">No customer data yet</p>
          <Button asChild variant="outline" className="w-full"><Link to={paths.customers} state={{ openCreate: true }}><UserPlus /> Add customer</Link></Button>
        </>
      ) : (
        <ol className="mt-2 divide-y divide-border">
          {customers.map((customer, index) => (
            <li key={customer.customerId} className="flex items-center justify-between gap-3 py-2.5 text-[15px]">
              <span className="flex min-w-0 items-center gap-2.5"><span className="tabular w-4 text-[13px] text-muted-foreground">{index + 1}</span><span className="truncate font-medium">{customer.name}</span></span>
              <span className="shrink-0 text-right"><MoneyText value={customer.spend} maskable compact className="font-semibold" /><span className="tabular block text-[13px] text-muted-foreground">{customer.visits} visits</span></span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}
