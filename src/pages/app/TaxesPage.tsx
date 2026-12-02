import { ArrowLeft, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ConfirmDialog, CountTabs, ErrorState, PageHeader } from '@/components/shared'
import { TaxBulkMenu } from '@/components/taxes/TaxBulkMenu'
import { TaxCollectedPanel } from '@/components/taxes/TaxCollectedPanel'
import { TaxRatePanel } from '@/components/taxes/TaxRatePanel'
import { percentText, TaxRatesList } from '@/components/taxes/TaxRatesList'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useTaxRates } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useSession } from '@/hooks/useAuth'
import { paths } from '@/navigation/paths'
import { archiveTaxRate, deleteTaxRate, restoreTaxRate, updateTaxRate } from '@/services'
import type { TaxRate } from '@/types'

type TabKey = 'rates' | 'collected'

/** The sentence in the status strip: what checkout is doing about tax right now. */
function statusText(active: TaxRate[]): string {
  if (active.length === 0) return 'No tax is added at checkout right now.'
  const names = active.map((t) => `${t.name} (${percentText(t.rate)})`)
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
  return `${list} ${active.length === 1 ? 'is' : 'are'} charged on every sale at checkout.`
}

export default function TaxesPage() {
  const { store } = useSession()
  const rates = useTaxRates()
  const [tab, setTab] = useState<TabKey>('rates')
  const [panelOpen, setPanelOpen] = useState(false)
  const [editing, setEditing] = useState<TaxRate | null>(null)
  const [confirm, setConfirm] = useState<{ kind: 'archive' | 'delete'; rate: TaxRate } | null>(null)

  const all = rates.data ?? []
  const live = all.filter((t) => !t.archived)
  const active = live.filter((t) => t.active)
  const ordered = [...live, ...all.filter((t) => t.archived)]

  const toggle = useAppMutation((input: { rate: TaxRate; active: boolean }) => updateTaxRate(input.rate.id, { active: input.active }), {
    success: (saved) => ({ title: saved.active ? 'Tax rate switched on' : 'Tax rate switched off', detail: saved.active ? `${saved.name} is now charged at checkout.` : `${saved.name} is no longer charged at checkout.` }),
    errorTitle: 'Tax rate not changed',
  })
  const archive = useAppMutation(archiveTaxRate, { success: (saved) => ({ title: 'Tax rate archived', detail: `${saved.name} is no longer charged. Past sales keep their tax.` }), errorTitle: 'Tax rate not archived', onSuccess: () => setConfirm(null) })
  const restore = useAppMutation(restoreTaxRate, { success: (saved) => ({ title: 'Tax rate restored', detail: `${saved.name} is back in your list.` }), errorTitle: 'Tax rate not restored' })
  const remove = useAppMutation((rate: TaxRate) => deleteTaxRate(rate.id), { success: (_, rate) => ({ title: 'Tax rate deleted', detail: `${rate.name} has been removed.` }), errorTitle: 'Tax rate not deleted', onSuccess: () => setConfirm(null) })

  const openPanel = (rate: TaxRate | null) => { setEditing(rate); setPanelOpen(true) }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tax rates"
        badge={<Badge variant="warning" shape="pill" className="text-[13px] font-medium">{store.name} only</Badge>}
        subtitle={`Tax charged on ${store.name} sales at checkout.`}
        actions={<Button variant="outline" asChild><Link to={paths.settings}><ArrowLeft /> Settings</Link></Button>}
      />
      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        {rates.isLoading ? <Skeleton className="h-5 w-64" /> : (
          <p className="flex items-center gap-2.5 text-[15px] font-semibold">
            {active.length > 0 && <span aria-hidden className="size-2 shrink-0 rounded-full bg-success" />}
            {statusText(active)}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <TaxBulkMenu rates={all} />
          <Button onClick={() => openPanel(null)}><Plus /> Add rate</Button>
        </div>
      </Card>
      <CountTabs<TabKey> tabs={[{ value: 'rates', label: 'Tax rates' }, { value: 'collected', label: 'Tax collected' }]} value={tab} onValueChange={setTab} />
      <Card className="p-4 sm:p-5">
        {tab === 'collected' ? (
          <TaxCollectedPanel storeName={store.name} />
        ) : rates.isLoading ? (
          <div className="space-y-3 p-2">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : rates.error ? (
          <ErrorState onRetry={() => void rates.refetch()} />
        ) : ordered.length === 0 ? (
          <div className="rounded-xl bg-muted/60 px-6 py-12 text-center">
            <h3 className="text-base font-semibold">No tax rates yet</h3>
            <p className="mx-auto mt-1.5 max-w-lg text-[15px] text-muted-foreground">Right now customers pay the item price and nothing more. If you charge VAT, add the rate here and Isowo works it out on every sale.</p>
            <Button className="mt-5" onClick={() => openPanel(null)}><Plus /> Add rate</Button>
          </div>
        ) : (
          <TaxRatesList
            rates={ordered}
            busyId={toggle.isPending ? toggle.variables?.rate.id : null}
            onToggle={(rate, next) => toggle.mutate({ rate, active: next })}
            onEdit={openPanel}
            onArchive={(rate) => setConfirm({ kind: 'archive', rate })}
            onRestore={(rate) => restore.mutate(rate.id)}
            onDelete={(rate) => setConfirm({ kind: 'delete', rate })}
          />
        )}
      </Card>

      <TaxRatePanel open={panelOpen} onOpenChange={setPanelOpen} rate={editing} existing={all} storeName={store.name} />
      <ConfirmDialog
        open={Boolean(confirm)}
        onOpenChange={(next) => !next && setConfirm(null)}
        title={confirm?.kind === 'archive' ? `Archive ${confirm.rate.name}?` : `Delete ${confirm?.rate.name ?? 'rate'}?`}
        description={confirm?.kind === 'archive'
          ? 'Checkout stops charging this rate. Past sales keep their tax and you can restore the rate later.'
          : 'The rate is removed for good. Tax already collected on past sales stays in your records.'}
        confirmLabel={confirm?.kind === 'archive' ? 'Archive rate' : 'Delete rate'}
        destructive
        loading={archive.isPending || remove.isPending}
        onConfirm={() => confirm && (confirm.kind === 'archive' ? archive.mutate(confirm.rate.id) : remove.mutate(confirm.rate))}
      />
    </div>
  )
}
