import { Archive, ArchiveRestore, ArrowLeftRight, Pencil, Plus, Store as StoreIcon } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDialog, CountTabs, DataTable, EmptyState, type DataTableColumn } from '@/components/shared'
import { SettingsShell } from '@/components/settings/SettingsShell'
import { StoreFormPanel } from '@/components/settings/StoreFormPanel'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useStores } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useAuth, useSession } from '@/hooks/useAuth'
import { archiveStore, restoreStore } from '@/services'
import type { Store } from '@/types'
import { formatDate } from '@/utils/format'
import { errorMessage, notify } from '@/utils/toast'

type Tab = 'open' | 'archived'

/** Settings → Stores: every branch, with add, edit, archive, restore and switch. */
export default function StoresSettingsPage() {
  const session = useSession()
  const { switchStore } = useAuth()
  const stores = useStores({ includeArchived: true })
  const [tab, setTab] = useState<Tab>('open')
  const [panel, setPanel] = useState<{ open: boolean; store: Store | null }>({ open: false, store: null })
  const [archiving, setArchiving] = useState<Store | null>(null)
  const [switching, setSwitching] = useState<string | null>(null)

  const all = stores.data ?? []
  const open = all.filter((s) => !s.archived)
  const archived = all.filter((s) => s.archived)
  const rows = tab === 'open' ? open : archived

  const archive = useAppMutation(archiveStore, { refreshSession: true, success: (s) => ({ title: 'Store archived', detail: `${s.name} is hidden from the store picker. Its records are kept.` }), errorTitle: 'Store not archived', onSuccess: () => setArchiving(null) })
  const restore = useAppMutation(restoreStore, { refreshSession: true, success: (s) => ({ title: 'Store restored', detail: `${s.name} is back in the store picker.` }), errorTitle: 'Store not restored' })

  const onSwitch = async (store: Store) => {
    setSwitching(store.id)
    try {
      await switchStore(store.id)
      notify.success('Store switched', `You are now working in ${store.name}.`)
    } catch (error) {
      notify.error('Store not switched', errorMessage(error))
    } finally {
      setSwitching(null)
    }
  }

  const columns: DataTableColumn<Store>[] = [
    {
      key: 'name', header: 'Store',
      cell: (s) => (
        <div className="flex items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"><StoreIcon className="size-[18px]" /></span>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 font-semibold">{s.name}{s.id === session.store.id && <Badge variant="primary">Current</Badge>}</p>
            <p className="text-[13px] text-muted-foreground">Code {s.code}</p>
          </div>
        </div>
      ),
    },
    { key: 'address', header: 'Address', hideBelow: 'md', cell: (s) => s.address || <span className="text-muted-foreground">No address yet</span> },
    { key: 'phone', header: 'Phone', hideBelow: 'sm', cell: (s) => s.phone || <span className="text-muted-foreground">None</span> },
    { key: 'createdAt', header: 'Added', hideBelow: 'lg', cell: (s) => formatDate(s.createdAt) },
    {
      key: 'switch', header: '', align: 'right',
      cell: (s) => (!s.archived && s.id !== session.store.id ? <Button variant="outline" size="sm" loading={switching === s.id} onClick={() => void onSwitch(s)}><ArrowLeftRight /> Switch</Button> : null),
    },
  ]

  return (
    <SettingsShell
      title="Stores"
      subtitle="Each store keeps its own stock, sales, staff and settings."
      actions={<Button onClick={() => setPanel({ open: true, store: null })}><Plus /> Add store</Button>}
    >
      <div className="space-y-4">
        <CountTabs value={tab} onValueChange={(value) => setTab(value as Tab)} tabs={[{ value: 'open', label: 'Open', count: open.length }, { value: 'archived', label: 'Archived', count: archived.length }]} />
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(s) => s.id}
          loading={stores.isLoading}
          error={stores.error}
          onRetry={() => void stores.refetch()}
          minWidth={420}
          rowActions={(s) => (s.archived
            ? [{ label: 'Restore store', icon: ArchiveRestore, onSelect: () => restore.mutate(s.id) }]
            : [
                { label: 'Edit store', icon: Pencil, onSelect: () => setPanel({ open: true, store: s }) },
                { label: 'Archive store', icon: Archive, destructive: true, onSelect: () => setArchiving(s) },
              ])}
          empty={tab === 'open'
            ? <EmptyState icon={StoreIcon} title="No open stores" description="Add a store to start selling from it." action={<Button onClick={() => setPanel({ open: true, store: null })}><Plus /> Add store</Button>} />
            : <EmptyState icon={Archive} title="Nothing archived" description="A store you archive moves here. Its sales and stock records are kept, and you can restore it at any time." />}
        />
      </div>
      <StoreFormPanel open={panel.open} onOpenChange={(next) => setPanel((p) => ({ ...p, open: next }))} store={panel.store} existing={all} />
      <ConfirmDialog
        open={Boolean(archiving)}
        onOpenChange={(next) => !next && setArchiving(null)}
        title={`Archive ${archiving?.name ?? 'this store'}?`}
        description="The store leaves the store picker and nobody can sell from it. Its stock, sales and staff records are kept, and you can restore it later."
        confirmLabel="Archive store"
        destructive
        loading={archive.isPending}
        onConfirm={() => archiving && archive.mutate(archiving.id)}
      />
    </SettingsShell>
  )
}
