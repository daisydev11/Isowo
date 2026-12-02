import { ClipboardCheck, ClipboardList, Download, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ConfirmDialog, DataTable, EmptyState, ListToolbar, TablePagination, type DataTableColumn } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useListState } from '@/hooks/useListState'
import { adjustStock } from '@/services'
import type { Product } from '@/types'
import { cn } from '@/utils/cn'
import { downloadTextFile, toCsv } from '@/utils/csv'
import { dayKey } from '@/utils/date'
import { formatNumber, plural } from '@/utils/format'
import { ItemThumb } from './ItemCells'

interface AuditLine {
  key: string
  product: Product
  variantId?: string
  variantName?: string
  sku?: string
  onRecord: number
}

interface Change { line: AuditLine; delta: number }

const toLines = (products: Product[]): AuditLine[] =>
  products.filter((p) => p.type === 'product' && p.status === 'active').flatMap((p) =>
    p.variants.length > 0
      ? p.variants.map((v) => ({ key: `${p.id}:${v.id}`, product: p, variantId: v.id, variantName: v.name, sku: v.sku ?? p.sku, onRecord: v.stock }))
      : [{ key: p.id, product: p, sku: p.sku, onRecord: p.quantity }],
  )

/** A typed count is usable when it is a whole number, zero or more. */
const readCount = (value: string | undefined): number | null => {
  if (value === undefined || value.trim() === '') return null
  const n = Number(value)
  return Number.isInteger(n) && n >= 0 ? n : NaN
}

const searchText = (line: AuditLine) => [line.product.name, line.variantName, line.sku, line.product.category].filter(Boolean).join(' ')
const SORTS = [{ value: 'name', label: 'Name, A to Z' }, { value: 'category', label: 'By category' }, { value: 'onRecord', label: 'On record, low to high' }]

export function StockAuditTab({ products, loading, error, onRetry }: { products: Product[]; loading: boolean; error: unknown; onRetry: () => void }) {
  const [counts, setCounts] = useState<Record<string, string>>({})
  const [confirming, setConfirming] = useState(false)
  const lines = useMemo(() => toLines(products), [products])
  const list = useListState({ rows: lines, searchText, sortValue: (line, key) => (key === 'name' ? `${line.product.name} ${line.variantName ?? ''}` : key === 'category' ? (line.product.category ?? '') : line.onRecord), initialSort: { key: 'name', direction: 'asc' }, initialPageSize: 25 })

  const counted = lines.filter((line) => readCount(counts[line.key]) !== null)
  const invalid = counted.filter((line) => Number.isNaN(readCount(counts[line.key])))
  const changes: Change[] = counted.map((line) => ({ line, delta: (readCount(counts[line.key]) as number) - line.onRecord })).filter((c) => !Number.isNaN(c.delta) && c.delta !== 0)
  const net = changes.reduce((sum, c) => sum + c.delta, 0)

  const apply = useAppMutation(
    async (input: Change[]) => {
      for (const { line, delta } of input) await adjustStock(line.product.id, delta, { variantId: line.variantId, reason: 'Stock audit count' })
      return input.length
    },
    {
      success: (count) => ({ title: 'Stock audit applied', detail: `${plural(count, 'stock count')} corrected to match what you counted.` }),
      errorTitle: 'Audit not fully applied',
      onSuccess: () => { setCounts({}); setConfirming(false) },
    },
  )

  const exportSheet = () =>
    downloadTextFile(`isowo-count-sheet-${dayKey(new Date())}.csv`, toCsv(['Item', 'Variant', 'SKU', 'Category', 'On Record', 'Counted'], lines.map((l) => [l.product.name, l.variantName ?? '', l.sku ?? '', l.product.category ?? '', l.onRecord, counts[l.key] ?? ''])))

  const columns: DataTableColumn<AuditLine>[] = [
    {
      key: 'name', header: 'Item', sortable: true,
      cell: (line) => (
        <div className="flex min-w-[120px] items-center gap-3">
          <span className="hidden sm:block"><ItemThumb product={line.product} /></span>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-medium">{line.product.name}</p>
            <p className="truncate text-[13px] text-muted-foreground">{line.variantName ?? line.product.category ?? 'No variants'}</p>
          </div>
        </div>
      ),
    },
    { key: 'sku', header: 'SKU', hideBelow: 'md', cell: (line) => <span className="text-muted-foreground">{line.sku ?? '—'}</span> },
    { key: 'onRecord', header: 'On record', sortable: true, align: 'right', cell: (line) => <span className="tabular">{formatNumber(line.onRecord)}</span> },
    {
      key: 'counted', header: 'Counted', align: 'right',
      cell: (line) => (
        <Input
          aria-label={`Counted quantity for ${line.product.name}${line.variantName ? `, ${line.variantName}` : ''}`}
          value={counts[line.key] ?? ''}
          onChange={(e) => setCounts((current) => ({ ...current, [line.key]: e.target.value }))}
          placeholder="Count"
          inputMode="numeric"
          invalid={Number.isNaN(readCount(counts[line.key]))}
          className="ml-auto h-10 w-20 text-right sm:w-24"
        />
      ),
    },
    {
      key: 'variance', header: 'Variance', align: 'right',
      cell: (line) => {
        const count = readCount(counts[line.key])
        if (count === null) return <span className="text-muted-foreground">—</span>
        if (Number.isNaN(count)) return <span className="text-[13px] font-medium text-destructive dark:text-red-300">Whole numbers only</span>
        const delta = count - line.onRecord
        return <span className={cn('tabular font-semibold', delta === 0 ? 'text-success' : delta > 0 ? 'text-primary' : 'text-warning')}>{delta === 0 ? 'Matches' : `${delta > 0 ? '+' : '−'}${formatNumber(Math.abs(delta))}`}</span>
      },
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-card-border bg-card p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold">Count what is on the shelf</p>
          <p className="tabular mt-0.5 text-[13px] text-muted-foreground">
            {counted.length} of {plural(lines.length, 'line')} counted · {plural(changes.length, 'difference')}
            {changes.length > 0 && ` · net ${net > 0 ? '+' : net < 0 ? '−' : ''}${plural(Math.abs(net), 'unit')}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" disabled={lines.length === 0} onClick={exportSheet}><Download /> Count sheet</Button>
          <Button variant="ghost" size="sm" disabled={counted.length === 0} onClick={() => setCounts({})}><RotateCcw /> Clear counts</Button>
          <Button size="sm" disabled={changes.length === 0 || invalid.length > 0} onClick={() => setConfirming(true)}><ClipboardCheck /> Apply adjustments</Button>
        </div>
      </div>
      <ListToolbar search={list.search} onSearchChange={list.setSearch} searchPlaceholder="Search item, variant or SKU" sortOptions={SORTS} sortValue={list.sort?.key} onSortChange={(key) => list.setSort({ key, direction: 'asc' })} />
      <DataTable
        columns={columns}
        rows={list.pageRows}
        rowKey={(line) => line.key}
        sort={list.sort}
        onSortToggle={list.toggleSort}
        loading={loading}
        error={error}
        onRetry={onRetry}
        minWidth={480}
        empty={<EmptyState icon={ClipboardList} title={list.search ? 'No lines match' : 'Nothing to count yet'} description={list.search ? 'Try a different search.' : 'Add products to your inventory and they will appear on this count sheet.'} />}
      />
      <TablePagination page={list.page} pageCount={list.pageCount} pageSize={list.pageSize} total={list.total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} pageSizes={[25, 50, 100]} />
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Apply ${plural(changes.length, 'stock adjustment')}?`}
        description={`Stock on record will change to match your count (net ${net > 0 ? '+' : net < 0 ? '−' : ''}${plural(Math.abs(net), 'unit')}). Each change is written to the Activity Log as a stock audit.`}
        confirmLabel="Apply adjustments"
        loading={apply.isPending}
        onConfirm={() => apply.mutate(changes)}
      />
    </div>
  )
}
