import { ArrowLeftRight, Ban, Boxes, PackageCheck, Pencil, Store, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState } from '@/components/shared'
import { useCatalogue } from '@/components/tools/catalogue'
import { RecordToolPage } from '@/components/tools/RecordToolPage'
import { Button } from '@/components/ui/button'
import { useStores } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useSession } from '@/hooks/useAuth'
import { paths } from '@/navigation/paths'
import { completeStockTransfer } from '@/services'
import type { ToolRecord } from '@/types'
import { plural } from '@/utils/format'

const units = (records: ToolRecord[]) => records.reduce((total, r) => total + r.lines.reduce((sum, l) => sum + l.quantity, 0), 0)

export default function StockTransfersTool() {
  const { store } = useSession()
  const stores = useStores()
  const { options } = useCatalogue('product')
  const others = (stores.data ?? []).filter((s) => s.id !== store.id)
  const complete = useAppMutation((record: ToolRecord) => completeStockTransfer(record.id), {
    success: (saved) => ({ title: 'Transfer completed', detail: `${plural(units([saved]), 'unit')} moved to ${saved.partyName}.` }),
    errorTitle: 'Transfer not completed',
  })

  return (
    <RecordToolPage
      title="Stock Transfers"
      subtitle={`Send stock from ${store.name} to another of your stores`}
      help="Raise a transfer when goods leave this store. When they arrive, complete it: the units come off this store's stock and are added to the other store."
      icon={ArrowLeftRight}
      form={{ kind: 'stock-transfer', noun: 'stock transfer', partyLabel: 'Send to', partyPlaceholder: 'Choose a store', partyEmpty: 'Add another store in Settings first.', dateLabel: 'Transfer date', dateType: 'date', linesLabel: 'Items', capToStock: true }}
      statuses={['pending', 'completed', 'cancelled']}
      open={['pending']}
      parties={others.map((s) => ({ id: s.id, name: s.name }))}
      options={options}
      hideTotal
      canEdit={(record) => record.storeId === store.id}
      emptyDescription="Moving goods between your stores? Record it here so both stock counts stay right."
      blocked={!stores.isLoading && others.length === 0 ? (
        <div className="rounded-2xl border border-card-border bg-card">
          <EmptyState icon={Store} title="You need a second store first" description={`Transfers move stock between two of your stores, and ${store.name} is the only one so far. Add another store, then come back to send stock to it.`} action={<Button asChild><Link to={paths.settingsPage.stores}>Add a store</Link></Button>} />
        </div>
      ) : undefined}
      stats={(records) => {
        const pending = records.filter((r) => r.status === 'pending')
        const done = records.filter((r) => r.status === 'completed')
        return [
          { label: 'In transit', icon: ArrowLeftRight, variant: pending.length ? 'warning' : 'default', value: pending.length, caption: `${plural(units(pending), 'unit')} on the way` },
          { label: 'Completed', icon: PackageCheck, value: done.length, caption: `${plural(units(done), 'unit')} moved` },
          { label: 'Other stores', icon: Boxes, value: others.length, caption: others.map((s) => s.name).slice(0, 2).join(', ') },
        ]
      }}
      rowActions={(record, { edit, remove, setStatus }) => record.status === 'pending'
        ? [
            { label: 'Complete transfer', icon: PackageCheck, onSelect: () => complete.mutate(record), disabled: complete.isPending },
            ...(record.storeId === store.id ? [{ label: 'Edit', icon: Pencil, onSelect: () => edit(record) }] : []),
            { label: 'Cancel transfer', icon: Ban, onSelect: () => setStatus(record, 'cancelled') },
          ]
        : [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => remove(record) }]}
    />
  )
}
