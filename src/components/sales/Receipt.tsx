import { Download, Mail, Printer } from 'lucide-react'
import { forwardRef, useRef, type ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useSession } from '@/hooks/useAuth'
import { useStoreSettings } from '@/hooks/queries'
import { capabilities, emailReceipt } from '@/services'
import { PAYMENT_METHOD_LABELS, type Sale } from '@/types'
import { cn } from '@/utils/cn'
import { formatDate, formatMoney, formatTime } from '@/utils/format'
import { PAYMENT_STATUS_LABELS } from './cart'
import { downloadReceipt, printReceiptNode, type ReceiptParty } from './receiptFile'

/** Business and store lines printed at the top and bottom of every receipt. */
export function useReceiptParty(): ReceiptParty {
  const { business, store } = useSession()
  const settings = useStoreSettings()
  return {
    businessName: business.name,
    storeName: store.name,
    address: store.address ?? business.address,
    phone: store.phone ?? business.phone,
    email: business.email,
    logoUrl: settings.data?.showLogoOnReceipt ? business.logoUrl : undefined,
    footer: settings.data?.receiptFooter ?? '',
  }
}

function Line({ label, children, strong }: { label: ReactNode; children: ReactNode; strong?: boolean }) {
  return (
    <div className={cn('flex justify-between gap-4', strong && 'text-[15px] font-bold')}>
      <span className={strong ? '' : 'text-muted-foreground'}>{label}</span>
      <span className="tabular text-right">{children}</span>
    </div>
  )
}

const STATUS_VARIANT = { paid: 'success', partial: 'warning', unpaid: 'danger-soft' } as const

/** The receipt for one sale. Used after a sale completes and in the transaction detail panel. */
export const Receipt = forwardRef<HTMLDivElement, { sale: Sale; className?: string }>(({ sale, className }, ref) => {
  const party = useReceiptParty()
  const closed = sale.status !== 'completed'
  return (
    <div ref={ref} className={cn('rounded-2xl border border-card-border bg-background p-5 text-sm sm:p-6', className)}>
      <div className="text-center">
        {party.logoUrl && <img src={party.logoUrl} alt="" className="mx-auto mb-2 size-12 rounded-lg object-cover" />}
        <p className="text-lg font-bold leading-6">{party.businessName}</p>
        {party.storeName !== party.businessName && <p className="text-muted-foreground">{party.storeName}</p>}
        {party.address && <p className="text-[13px] text-muted-foreground">{party.address}</p>}
        <p className="text-[13px] text-muted-foreground">{[party.phone, party.email].filter(Boolean).join(' · ')}</p>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 border-y border-dashed border-border py-3">
        <span className="tabular text-[15px] font-semibold">{sale.receiptNo}</span>
        {closed ? <Badge variant="danger-soft">{sale.status === 'voided' ? 'Voided' : 'Returned'}</Badge> : <Badge variant={STATUS_VARIANT[sale.paymentStatus]}>{PAYMENT_STATUS_LABELS[sale.paymentStatus]}</Badge>}
      </div>

      <div className="mt-3 space-y-1.5">
        <Line label="Date">{formatDate(sale.createdAt)}, {formatTime(sale.createdAt)}</Line>
        <Line label="Customer">{sale.customerName}</Line>
        <Line label="Billed by">{sale.billedByName}</Line>
      </div>

      <table className="mt-4 w-full border-collapse">
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase tracking-[0.6px] text-muted-foreground">
            <th scope="col" className="py-2 font-medium">Item</th>
            <th scope="col" className="py-2 text-center font-medium">Qty</th>
            <th scope="col" className="py-2 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody>
          {sale.items.map((item) => (
            <tr key={item.id} className="border-b border-border/60 align-top">
              <td className="py-2 pr-2">
                <span className="font-medium">{item.name}</span>
                <span className="block text-[13px] text-muted-foreground">{item.variantName ? `${item.variantName} · ` : ''}{formatMoney(item.unitPrice)} each</span>
              </td>
              <td className="tabular py-2 text-center">{item.quantity}</td>
              <td className="tabular py-2 text-right">{formatMoney(item.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-3 space-y-1.5">
        <Line label="Subtotal">{formatMoney(sale.subtotal)}</Line>
        {sale.discountAmount > 0 && <Line label="Discount">-{formatMoney(sale.discountAmount)}</Line>}
        {sale.taxLines.map((tax) => <Line key={tax.taxRateId} label={`${tax.name} (${tax.rate}%)`}>{formatMoney(tax.amount)}</Line>)}
        <div className="border-t border-border pt-2"><Line label="Total" strong>{formatMoney(sale.total)}</Line></div>
        <Line label="Paid">{formatMoney(sale.amountPaid)}</Line>
        <Line label="Balance"><span className={sale.balance > 0 ? 'font-semibold text-warning' : ''}>{formatMoney(sale.balance)}</span></Line>
      </div>

      {sale.payments.length > 0 && (
        <div className="mt-4 border-t border-dashed border-border pt-3">
          <p className="mb-1.5 text-xs font-medium uppercase tracking-[0.6px] text-muted-foreground">Payments</p>
          <div className="space-y-1.5">
            {sale.payments.map((p) => <Line key={p.id} label={`${PAYMENT_METHOD_LABELS[p.method]} · ${formatDate(p.paidAt)}`}>{formatMoney(p.amount)}</Line>)}
          </div>
        </div>
      )}

      {sale.note && <p className="mt-4 rounded-lg bg-muted/60 px-3 py-2 text-[13px]"><span className="font-semibold">Note:</span> {sale.note}</p>}
      {party.footer && <p className="mt-4 border-t border-dashed border-border pt-3 text-center text-[13px] text-muted-foreground">{party.footer}</p>}
    </div>
  )
})
Receipt.displayName = 'Receipt'

/** A receipt with its Print and Download buttons above it. `extra` adds buttons to the same row. */
export function ReceiptWithActions({ sale, extra, className }: { sale: Sale; extra?: ReactNode; className?: string }) {
  const node = useRef<HTMLDivElement>(null)
  const party = useReceiptParty()
  const email = useAppMutation(emailReceipt, {
    success: (result) => (result.sent ? { title: 'Receipt emailed', detail: `${sale.receiptNo} is on its way to ${sale.customerName}.` } : { title: 'Receipt not sent', detail: 'It could not be sent just now. Try again in a minute.' }),
    errorTitle: 'Receipt not emailed',
  })
  return (
    <div className={className}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={() => node.current && printReceiptNode(node.current)}><Printer /> Print</Button>
        <Button variant="outline" onClick={() => downloadReceipt(sale, party)}><Download /> Download</Button>
        {/* Sent by the server to the address saved on the customer, so it shows only when online. */}
        {capabilities.email && <Button variant="outline" loading={email.isPending} onClick={() => email.mutate(sale.id)}><Mail /> Email</Button>}
        {extra}
      </div>
      <Receipt ref={node} sale={sale} />
    </div>
  )
}
