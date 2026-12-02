import { useState, type ReactNode } from 'react'
import { ConfirmDialog } from '@/components/shared'
import { useAppMutation } from '@/hooks/useAppMutation'
import { archiveProduct, deleteProduct, recordActivity, restoreProduct, updateProduct } from '@/services'
import type { Product } from '@/types'
import { downloadTextFile } from '@/utils/csv'
import { dayKey } from '@/utils/date'
import { plural } from '@/utils/format'
import { notify } from '@/utils/toast'
import { productsToCsv } from './inventoryCsv'

type Pending = { kind: 'archive' | 'delete'; product: Product } | { kind: 'bulk-archive'; products: Product[] }

export function exportProducts(products: Product[], label = 'inventory') {
  downloadTextFile(`isowo-${label}-${dayKey(new Date())}.csv`, productsToCsv(products))
  void recordActivity({ action: 'EXPORT', resourceType: 'Inventory', summary: `Exported ${plural(products.length, 'item')} to CSV`, details: { count: products.length } })
  notify.success('Export ready', `${plural(products.length, 'item')} saved as a CSV file.`)
}

/** Archive, restore, publish and delete for one item or many, with the confirm dialogs they need. */
export function useItemActions(onDone?: () => void) {
  const [pending, setPending] = useState<Pending | null>(null)
  const finish = () => { setPending(null); onDone?.() }

  const archive = useAppMutation(archiveProduct, { success: (p) => ({ title: 'Item archived', detail: `${p.name} is off your shelves. Restore it from Archived.` }), errorTitle: 'Item not archived', onSuccess: finish })
  const restore = useAppMutation(restoreProduct, { success: (p) => ({ title: 'Item restored', detail: `${p.name} is back in Items.` }), errorTitle: 'Item not restored', onSuccess: onDone })
  const publish = useAppMutation((id: string) => updateProduct(id, { status: 'active' }), { success: (p) => ({ title: 'Item published', detail: `${p.name} can now be sold.` }), errorTitle: 'Item not published' })
  const remove = useAppMutation((product: Product) => deleteProduct(product.id), { success: (_, p) => ({ title: 'Item deleted', detail: `${p.name} has been removed for good.` }), errorTitle: 'Item not deleted', onSuccess: finish })
  const many = useAppMutation(
    async (input: { products: Product[]; to: 'archived' | 'active' }) => {
      for (const product of input.products) await (input.to === 'archived' ? archiveProduct(product.id) : restoreProduct(product.id))
      return input.products.length
    },
    {
      success: (count, input) => ({ title: input.to === 'archived' ? 'Items archived' : 'Items restored', detail: `${plural(count, 'item')} moved to ${input.to === 'archived' ? 'Archived' : 'Items'}.` }),
      errorTitle: 'Some items were not moved',
      onSuccess: finish,
    },
  )

  let dialog: ReactNode = null
  if (pending?.kind === 'archive') {
    dialog = <ConfirmDialog open onOpenChange={(open) => !open && setPending(null)} title={`Archive ${pending.product.name}?`} description="It will leave your item list and the till. Past sales keep it, and you can restore it any time." confirmLabel="Archive item" destructive loading={archive.isPending} onConfirm={() => archive.mutate(pending.product.id)} />
  } else if (pending?.kind === 'delete') {
    dialog = <ConfirmDialog open onOpenChange={(open) => !open && setPending(null)} title={`Delete ${pending.product.name}?`} description="This removes the item and its stock count for good. Items that appear on past sales cannot be deleted; archive those instead." confirmLabel="Delete item" destructive loading={remove.isPending} onConfirm={() => remove.mutate(pending.product)} />
  } else if (pending?.kind === 'bulk-archive') {
    const count = pending.products.length
    dialog = <ConfirmDialog open onOpenChange={(open) => !open && setPending(null)} title={`Archive ${plural(count, 'item')}?`} description="They will leave your item list and the till. You can restore them from the Archived tab." confirmLabel="Archive items" destructive loading={many.isPending} onConfirm={() => many.mutate({ products: pending.products, to: 'archived' })} />
  }

  return {
    dialog,
    askArchive: (product: Product) => setPending({ kind: 'archive', product }),
    askDelete: (product: Product) => setPending({ kind: 'delete', product }),
    askBulkArchive: (products: Product[]) => setPending({ kind: 'bulk-archive', products }),
    restore: (product: Product) => restore.mutate(product.id),
    restoreMany: (products: Product[]) => many.mutate({ products, to: 'active' }),
    publish: (product: Product) => publish.mutate(product.id),
    busy: many.isPending,
  }
}

export type ItemActions = ReturnType<typeof useItemActions>
