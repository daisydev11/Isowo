import { Archive, BarChart3, ClipboardList, Coins, FileText, Package, Plus, TriangleAlert, Truck } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BulkOperationsPanel } from '@/components/inventory/BulkOperationsPanel'
import { ItemDetailPanel } from '@/components/inventory/ItemDetailPanel'
import { ItemFormPanel } from '@/components/inventory/ItemFormPanel'
import { ItemsTable } from '@/components/inventory/ItemsTable'
import { StockAuditTab } from '@/components/inventory/StockAuditTab'
import { useItemActions } from '@/components/inventory/useItemActions'
import { CountTabs, MoneyText, PageHeader, StatCard, StatGrid } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { useInventorySummary, useProducts } from '@/hooks/queries'
import { useSession } from '@/hooks/useAuth'
import { paths } from '@/navigation/paths'
import type { Product, ProductStatus } from '@/types'
import { formatPercent, plural } from '@/utils/format'

type TabKey = 'items' | 'drafts' | 'archived' | 'audit'
const TAB_STATUS: Record<Exclude<TabKey, 'audit'>, ProductStatus> = { items: 'active', drafts: 'draft', archived: 'archived' }

export default function InventoryPage() {
  const { store } = useSession()
  const products = useProducts()
  const summary = useInventorySummary()
  const [tab, setTab] = useState<TabKey>('items')
  const [form, setForm] = useState<{ open: boolean; product: Product | null }>({ open: false, product: null })
  const [detail, setDetail] = useState<{ id: string; adjust: boolean } | null>(null)
  const [bulkOpen, setBulkOpen] = useState(false)
  const actions = useItemActions(() => setDetail(null))

  const all = useMemo(() => products.data ?? [], [products.data])
  const categories = useMemo(() => Array.from(new Set(all.map((p) => p.category).filter((c): c is string => Boolean(c)))).sort(), [all])
  const viewing = detail ? (all.find((p) => p.id === detail.id) ?? null) : null
  const low = summary.data?.lowStockCount ?? 0
  const openForm = (product: Product | null) => { setDetail(null); setForm({ open: true, product }) }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory"
        help="Everything you sell: products you keep in stock and services you offer, with prices and how many are left."
        subtitle={`Items and stock for ${store.name}`}
        actions={
          <>
            <Button variant="outline" onClick={() => setBulkOpen(true)}><FileText /> Bulk Operations</Button>
            <Button onClick={() => openForm(null)}><Plus /> Add Item</Button>
          </>
        }
      />

      <div className="flex items-center justify-between gap-4 rounded-xl border border-card-border bg-muted/60 px-4 py-3">
        <p className="flex min-w-0 items-center gap-2.5 text-[15px] font-medium">
          <Truck className="size-[18px] shrink-0 text-primary" aria-hidden />
          <span>Expecting new goods? Track an incoming delivery here.</span>
        </p>
        <Link to={paths.partners} className="shrink-0 text-[13px] font-medium text-muted-foreground hover:text-foreground hover:underline">View all</Link>
      </div>

      <StatGrid>
        <StatCard label="Total Cost Value" icon={Package} loading={summary.isLoading} value={<MoneyText value={summary.data?.totalCostValue ?? 0} />} caption="What the stock on hand cost you" />
        <StatCard label="Total Retail Value" icon={Coins} loading={summary.isLoading} value={<MoneyText value={summary.data?.totalRetailValue ?? 0} />} caption="What you take in if it all sells" />
        <StatCard label="Projected Gross Margin" icon={BarChart3} loading={summary.isLoading} value={formatPercent(summary.data?.projectedMarginPct ?? 0)} caption="Worked out from today's stock" />
        <StatCard label="Low Stock Items" icon={TriangleAlert} variant="warning" loading={summary.isLoading} value={low} caption={low === 0 ? 'Nothing needs restocking right now' : `${plural(low, 'item is', 'items are')} at or below reorder level`} />
      </StatGrid>

      <CountTabs<TabKey>
        value={tab}
        onValueChange={setTab}
        tabs={[
          { value: 'items', label: 'Items', count: all.filter((p) => p.status === 'active').length },
          { value: 'drafts', label: 'Drafts', icon: FileText },
          { value: 'archived', label: 'Archived', icon: Archive },
          { value: 'audit', label: 'Stock Audit', icon: ClipboardList },
        ]}
      />

      {tab === 'audit' ? (
        <StockAuditTab products={all} loading={products.isLoading} error={products.error} onRetry={() => void products.refetch()} />
      ) : (
        <ItemsTable
          key={tab}
          status={TAB_STATUS[tab]}
          products={all.filter((p) => p.status === TAB_STATUS[tab])}
          categories={categories}
          loading={products.isLoading}
          error={products.error}
          onRetry={() => void products.refetch()}
          actions={actions}
          onAdd={() => openForm(null)}
          onView={(p) => setDetail({ id: p.id, adjust: false })}
          onEdit={openForm}
          onAdjust={(p) => setDetail({ id: p.id, adjust: true })}
        />
      )}

      <ItemFormPanel open={form.open} onOpenChange={(open) => setForm((current) => ({ ...current, open }))} product={form.product} categories={categories} />
      <ItemDetailPanel product={viewing} focusAdjust={detail?.adjust} onClose={() => setDetail(null)} onEdit={openForm} onArchive={actions.askArchive} onRestore={actions.restore} />
      <BulkOperationsPanel open={bulkOpen} onOpenChange={setBulkOpen} products={all} />
      {actions.dialog}
    </div>
  )
}
