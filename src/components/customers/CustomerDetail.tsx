import { Mail, MapPin, Pencil, Phone, ReceiptText, StickyNote } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { Avatar, EmptyState, ErrorState, MoneyText, SlideOver } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useSales } from '@/hooks/queries'
import type { CustomerWithStats, Sale } from '@/types'
import { formatDate } from '@/utils/format'

interface Props {
  customer: CustomerWithStats | null
  onOpenChange: (open: boolean) => void
  onEdit: (customer: CustomerWithStats) => void
}

function DetailRow({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
        <dd className="break-words text-[15px]">{children}</dd>
      </div>
    </div>
  )
}

function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-card-border bg-card p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 break-words text-base font-bold">{children}</p>
    </div>
  )
}

function saleBadge(sale: Sale) {
  if (sale.status !== 'completed') return <Badge variant="neutral">{sale.status === 'voided' ? 'Voided' : 'Returned'}</Badge>
  if (sale.paymentStatus === 'paid') return <Badge variant="success">Paid</Badge>
  return <Badge variant="warning">{sale.paymentStatus === 'partial' ? 'Part paid' : 'Unpaid'}</Badge>
}

function PurchaseHistory({ customerId }: { customerId: string }) {
  const sales = useSales({ customerId, allStores: true })
  if (sales.isLoading) return <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}</div>
  if (sales.error) return <ErrorState onRetry={() => void sales.refetch()} />
  if (!sales.data?.length) {
    return <EmptyState size="compact" icon={ReceiptText} title="No purchases yet" description="Sales you record for this customer will be listed here." />
  }
  return (
    <ul className="divide-y divide-border rounded-xl border border-card-border bg-card">
      {sales.data.slice(0, 25).map((sale) => (
        <li key={sale.id} className="flex items-center justify-between gap-3 px-3.5 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{sale.items.map((item) => item.name).slice(0, 2).join(', ')}{sale.items.length > 2 && ` +${sale.items.length - 2} more`}</p>
            <p className="tabular text-[13px] text-muted-foreground">{formatDate(sale.createdAt)} · {sale.receiptNo}</p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <MoneyText value={sale.total} className="text-sm font-semibold" />
            {saleBadge(sale)}
          </div>
        </li>
      ))}
      {sales.data.length > 25 && <li className="px-3.5 py-2.5 text-center text-[13px] text-muted-foreground">Showing the latest 25 of {sales.data.length}. See Transactions for the rest.</li>}
    </ul>
  )
}

/** Read-only view of one customer: contact details, what they have spent and what they bought. */
export function CustomerDetail({ customer: current, onOpenChange, onEdit }: Props) {
  // Keep the last customer on screen while the panel slides shut.
  const last = useRef(current)
  if (current) last.current = current
  const customer = current ?? last.current
  return (
    <SlideOver
      open={Boolean(current)}
      onOpenChange={onOpenChange}
      title="Customer details"
      footer={customer && !customer.archived ? <Button variant="outline" onClick={() => onEdit(customer)}><Pencil /> Edit customer</Button> : undefined}
    >
      {customer && (
        <>
          <div className="flex items-center gap-3">
            <Avatar name={customer.name} size={52} />
            <div className="min-w-0">
              <h3 className="truncate text-lg font-semibold leading-6">{customer.name}</h3>
              <p className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
                <span className="tabular">{customer.code}</span>
                {(customer.tag || customer.isWalkIn) && <Badge variant="outline" shape="pill">{customer.isWalkIn ? 'Walk-in' : customer.tag}</Badge>}
                {customer.archived && <Badge variant="neutral">Archived</Badge>}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Figure label="Total spend"><MoneyText value={customer.totalSpend} compact /></Figure>
            <Figure label="Visits">{customer.visits}</Figure>
            <Figure label="Balance owed"><MoneyText value={customer.balanceOwed} compact className={customer.balanceOwed > 0 ? 'text-warning' : undefined} /></Figure>
          </div>

          <section>
            <h4 className="text-xs font-semibold uppercase tracking-[0.6px] text-muted-foreground">Contact details</h4>
            <dl className="mt-1 divide-y divide-border">
              <DetailRow icon={Phone} label="Phone">{customer.phone ?? 'Not added'}</DetailRow>
              <DetailRow icon={Mail} label="Email">{customer.email ?? 'Not added'}</DetailRow>
              <DetailRow icon={MapPin} label="Address">{customer.address ?? 'Not added'}</DetailRow>
              {customer.notes && <DetailRow icon={StickyNote} label="Notes">{customer.notes}</DetailRow>}
            </dl>
            <p className="mt-2 text-[13px] text-muted-foreground">
              Customer since {formatDate(customer.createdAt)}{customer.lastVisit ? ` · last visit ${formatDate(customer.lastVisit)}` : ''}
            </p>
          </section>

          <section>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-[0.6px] text-muted-foreground">Purchase history</h4>
            <PurchaseHistory customerId={customer.id} />
          </section>
        </>
      )}
    </SlideOver>
  )
}
