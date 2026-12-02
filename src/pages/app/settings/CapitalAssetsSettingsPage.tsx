import { Boxes, Landmark, PiggyBank, Plus, Trash2, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDialog, EmptyState, MoneyText, StatCard, StatGrid } from '@/components/shared'
import { CapitalAssetPanel } from '@/components/settings/CapitalAssetPanel'
import { SettingsSection, SettingsShell } from '@/components/settings/SettingsShell'
import { Button } from '@/components/ui/button'
import { useSettings } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { removeCapitalAsset } from '@/services'
import type { CapitalAsset } from '@/types'
import { formatDate, formatMoney, plural } from '@/utils/format'

type Kind = CapitalAsset['kind']
const total = (rows: CapitalAsset[]) => rows.reduce((sum, row) => sum + row.amount, 0)

function EntryList({ rows, icon: Icon, onRemove }: { rows: CapitalAsset[]; icon: LucideIcon; onRemove: (entry: CapitalAsset) => void }) {
  return (
    <ul className="divide-y divide-border">
      {rows.map((entry) => (
        <li key={entry.id} className="flex items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"><Icon className="size-5" /></span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{entry.name}</p>
              <p className="truncate text-[13px] text-muted-foreground">{formatDate(entry.date)}{entry.note ? ` · ${entry.note}` : ''}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <MoneyText value={entry.amount} className="text-sm font-semibold" />
            <Button variant="ghost" size="icon-sm" aria-label={`Remove ${entry.name}`} onClick={() => onRemove(entry)}><Trash2 /></Button>
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Settings → Capital and assets: money put into the business and the things it owns. */
export default function CapitalAssetsSettingsPage() {
  const settings = useSettings()
  const [adding, setAdding] = useState<{ open: boolean; kind: Kind }>({ open: false, kind: 'capital' })
  const [removing, setRemoving] = useState<CapitalAsset | null>(null)
  const remove = useAppMutation((entry: CapitalAsset) => removeCapitalAsset(entry.id), {
    success: (_data, entry) => ({ title: entry.kind === 'capital' ? 'Capital entry removed' : 'Asset removed', detail: `${entry.name}, ${formatMoney(entry.amount)}, is off your records.` }),
    errorTitle: 'Entry not removed',
    onSuccess: () => setRemoving(null),
  })
  const byDate = (a: CapitalAsset, b: CapitalAsset) => b.date.localeCompare(a.date)
  const all = settings.data?.capitalAssets ?? []
  const capital = all.filter((e) => e.kind === 'capital').sort(byDate)
  const assets = all.filter((e) => e.kind === 'asset').sort(byDate)
  const open = (kind: Kind) => setAdding({ open: true, kind })

  return (
    <SettingsShell title="Capital and assets" subtitle="The money put into your business and the equipment it owns." help="These figures feed your Balance Sheet." loading={settings.isLoading} error={settings.error} onRetry={() => void settings.refetch()}>
      <div className="space-y-4">
        <StatGrid columns={3}>
          <StatCard label="Capital put in" icon={PiggyBank} value={<MoneyText value={total(capital)} />} caption={plural(capital.length, 'entry', 'entries')} />
          <StatCard label="Assets owned" icon={Boxes} value={<MoneyText value={total(assets)} />} caption={plural(assets.length, 'asset')} />
          <StatCard label="Capital and assets" icon={Landmark} variant="highlight" value={<MoneyText value={total(all)} />} caption="Both added together" />
        </StatGrid>

        <div className="grid gap-4 lg:grid-cols-2">
          <SettingsSection title="Opening capital" description="Money you or a partner put in to start or grow the business." aside={<Button variant="outline" size="sm" onClick={() => open('capital')}><Plus /> Record capital</Button>}>
            {capital.length === 0
              ? <EmptyState size="compact" icon={PiggyBank} title="No capital recorded" description="Start with your opening capital: the money you had when the business began." action={<Button onClick={() => open('capital')}><Plus /> Record capital</Button>} />
              : <EntryList rows={capital} icon={PiggyBank} onRemove={setRemoving} />}
          </SettingsSection>
          <SettingsSection title="Assets" description="Things the business owns and keeps using, at what they cost." aside={<Button variant="outline" size="sm" onClick={() => open('asset')}><Plus /> Add asset</Button>}>
            {assets.length === 0
              ? <EmptyState size="compact" icon={Boxes} title="No assets yet" description="List equipment such as a freezer, generator, shelves or a delivery bike." action={<Button onClick={() => open('asset')}><Plus /> Add asset</Button>} />
              : <EntryList rows={assets} icon={Boxes} onRemove={setRemoving} />}
          </SettingsSection>
        </div>
      </div>

      <CapitalAssetPanel open={adding.open} onOpenChange={(next) => setAdding((a) => ({ ...a, open: next }))} kind={adding.kind} />
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(next) => !next && setRemoving(null)}
        title={`Remove ${removing?.name ?? 'this entry'}?`}
        description={`${formatMoney(removing?.amount ?? 0)} comes off your ${removing?.kind === 'asset' ? 'assets' : 'capital'} total. This cannot be undone.`}
        confirmLabel="Remove"
        destructive
        loading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing)}
      />
    </SettingsShell>
  )
}
