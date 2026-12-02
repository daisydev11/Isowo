import { Ban, Building2, PackageCheck, Pencil, Trash2, Truck, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { MoneyText } from '@/components/shared'
import { useCatalogue } from '@/components/tools/catalogue'
import { RecordToolPage } from '@/components/tools/RecordToolPage'
import { Button } from '@/components/ui/button'
import { usePartners } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { paths } from '@/navigation/paths'
import { receivePurchaseOrder } from '@/services'
import type { ToolRecord } from '@/types'
import { plural } from '@/utils/format'

const sum = (records: ToolRecord[]) => records.reduce((total, r) => total + r.total, 0)
const units = (record: ToolRecord) => record.lines.reduce((total, l) => total + l.quantity, 0)

export default function PurchaseOrdersTool() {
  const partners = usePartners({ archived: false })
  const { options } = useCatalogue('product')
  const receive = useAppMutation((record: ToolRecord) => receivePurchaseOrder(record.id), {
    success: (saved) => ({ title: 'Delivery received', detail: `${plural(units(saved), 'unit')} from ${saved.partyName} added to stock.` }),
    errorTitle: 'Could not receive this order',
  })

  return (
    <RecordToolPage
      title="Purchase Orders"
      subtitle="Track what you have ordered from suppliers until it reaches your shelves"
      help="Raise an order when you buy stock. When the goods arrive, choose Receive stock and the quantities are added to Inventory for you."
      icon={Truck}
      form={{ kind: 'purchase-order', noun: 'purchase order', partyLabel: 'Supplier', partyPlaceholder: 'Choose a supplier', partyEmpty: <>No suppliers yet. <Link to={paths.partners} className="font-medium text-primary hover:underline">Add one in Partners</Link></>, dateLabel: 'Expected on', dateType: 'date', linesLabel: 'Items', priceFrom: 'cost', priceLabel: 'Unit cost' }}
      statuses={['ordered', 'received', 'cancelled']}
      open={['ordered']}
      parties={(partners.data ?? []).map((p) => ({ id: p.id, name: p.name }))}
      options={options}
      totalHeader="Order value"
      headerActions={<Button variant="outline" asChild><Link to={paths.tool('vendors')}><Building2 /> Vendors</Link></Button>}
      emptyDescription="Expecting new goods? Raise a purchase order and receive it into stock with one click when it arrives."
      stats={(records) => {
        const open = records.filter((r) => r.status === 'ordered')
        const late = open.filter((r) => new Date(r.date).getTime() < Date.now() - 86_400_000)
        const received = records.filter((r) => r.status === 'received')
        return [
          { label: 'On order', icon: Truck, value: <MoneyText value={sum(open)} />, caption: plural(open.length, 'open order') },
          { label: 'Running late', icon: Ban, variant: late.length ? 'warning' : 'default', value: late.length, caption: 'Past the expected date' },
          { label: 'Received', icon: Wallet, value: <MoneyText value={sum(received)} />, caption: plural(received.length, 'order') },
        ]
      }}
      rowActions={(record, { edit, remove, setStatus }) => record.status === 'ordered'
        ? [
            { label: 'Receive stock', icon: PackageCheck, onSelect: () => receive.mutate(record), disabled: receive.isPending },
            { label: 'Edit', icon: Pencil, onSelect: () => edit(record) },
            { label: 'Cancel order', icon: Ban, onSelect: () => setStatus(record, 'cancelled') },
          ]
        : [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => remove(record) }]}
    />
  )
}
