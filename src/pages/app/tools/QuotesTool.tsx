import { CircleX, FileCheck2, FileText, Pencil, Send, ShoppingCart, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { MoneyText } from '@/components/shared'
import type { SaleDraft } from '@/components/sales/cart'
import { useCatalogue } from '@/components/tools/catalogue'
import { RecordToolPage } from '@/components/tools/RecordToolPage'
import { useCustomers } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useSession } from '@/hooks/useAuth'
import { paths } from '@/navigation/paths'
import { setToolRecordStatus } from '@/services'
import type { ToolRecord } from '@/types'
import { formatPercent, plural } from '@/utils/format'
import { newId } from '@/utils/id'
import { readJson, writeJson } from '@/utils/storage'

const sum = (records: ToolRecord[]) => records.reduce((total, r) => total + r.total, 0)

export default function QuotesTool() {
  const navigate = useNavigate()
  const { business, store } = useSession()
  const customers = useCustomers({ archived: false })
  const { options } = useCatalogue('all')

  // Accepting a quote hands its items to New Sale: as router state, and as a saved draft so nothing is lost on the way.
  const convert = useAppMutation((record: ToolRecord) => setToolRecordStatus(record.id, 'accepted'), {
    success: (saved) => ({ title: 'Quote accepted', detail: `${saved.number} is waiting under Drafts in New Sale for ${saved.partyName}.` }),
    errorTitle: 'Could not convert this quote',
    onSuccess: (saved) => {
      const lines = saved.lines.flatMap((l) => (l.productId ? [{ productId: l.productId, variantId: l.variantId, quantity: l.quantity }] : []))
      const key = `isowo.saleDrafts.${business.id}.${store.id}`
      const draft: SaleDraft = { id: newId(), name: `${saved.number} · ${saved.partyName}`, lines, discount: null, total: saved.total, savedAt: new Date().toISOString() }
      writeJson(key, [draft, ...readJson<SaleDraft[]>(key, [])])
      navigate(paths.newSale, { state: { quote: { id: saved.id, number: saved.number, customerId: saved.partyId, customerName: saved.partyName, lines, draftId: draft.id } } })
    },
  })

  return (
    <RecordToolPage
      title="Quotes"
      subtitle="Price a job for a customer before they commit, then turn it into a sale"
      help="A quote holds items and prices for a named customer. Convert it to a sale when they say yes, or mark it declined."
      icon={FileText}
      form={{ kind: 'quote', noun: 'quote', partyLabel: 'Customer', partyPlaceholder: 'Choose a customer', partyEmpty: <>No saved customers yet. <Link to={paths.customers} className="font-medium text-primary hover:underline">Add one in Customers</Link></>, dateLabel: 'Valid until', dateType: 'date', linesLabel: 'Items', priceFrom: 'price', priceLabel: 'Unit price' }}
      statuses={['draft', 'sent', 'accepted', 'declined']}
      open={['draft', 'sent']}
      parties={(customers.data ?? []).filter((c) => !c.isWalkIn).map((c) => ({ id: c.id, name: c.name }))}
      options={options}
      totalHeader="Quote value"
      emptyDescription="Write up a quote for a saved customer. When they agree, convert it and the items are ready in New Sale."
      stats={(records) => {
        const open = records.filter((r) => r.status === 'draft' || r.status === 'sent')
        const accepted = records.filter((r) => r.status === 'accepted')
        const decided = accepted.length + records.filter((r) => r.status === 'declined').length
        return [
          { label: 'Open quotes', icon: FileText, value: <MoneyText value={sum(open)} />, caption: `${plural(open.length, 'quote')} waiting on a customer` },
          { label: 'Accepted', icon: FileCheck2, value: <MoneyText value={sum(accepted)} />, caption: plural(accepted.length, 'quote') },
          { label: 'Acceptance rate', icon: Send, value: decided ? formatPercent((accepted.length / decided) * 100, 0) : '–', caption: decided ? `Of ${plural(decided, 'decided quote')}` : 'No quotes decided yet' },
        ]
      }}
      rowActions={(record, { edit, remove, setStatus }) => record.status === 'draft' || record.status === 'sent'
        ? [
            { label: 'Convert to sale', icon: ShoppingCart, onSelect: () => convert.mutate(record), disabled: convert.isPending },
            ...(record.status === 'draft' ? [{ label: 'Mark as sent', icon: Send, onSelect: () => setStatus(record, 'sent') }] : []),
            { label: 'Edit', icon: Pencil, onSelect: () => edit(record) },
            { label: 'Mark as declined', icon: CircleX, onSelect: () => setStatus(record, 'declined') },
            { label: 'Delete', icon: Trash2, destructive: true, onSelect: () => remove(record) },
          ]
        : [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => remove(record) }]}
    />
  )
}
