import { Archive, ArchiveRestore, Download, Eye, FileText, Package, Pencil, Plus, Send, SlidersVertical, Trash2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { DataTable, EmptyState, ListToolbar, MoneyText, TablePagination, type DataTableColumn, type FilterChip, type RowAction } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { useListState } from '@/hooks/useListState'
import type { Product, ProductStatus } from '@/types'
import { plural } from '@/utils/format'
import { productMargin, productStock, stockLevel } from '@/utils/stock'
import { ItemFilterMenu, LEVEL_LABELS, NO_FILTERS, type ItemFilters } from './ItemFilterMenu'
import { ItemNameCell, MarginCell, StockCell, TypePill } from './ItemCells'
import { exportProducts, type ItemActions } from './useItemActions'

interface ItemsTableProps {
  status: ProductStatus
  products: Product[]
  categories: string[]
  loading: boolean
  error: unknown
  onRetry: () => void
  actions: ItemActions
  onAdd: () => void
  onView: (product: Product) => void
  onEdit: (product: Product) => void
  onAdjust: (product: Product) => void
}

const COLUMNS: DataTableColumn<Product>[] = [
  { key: 'name', header: 'Item Name', sortable: true, cell: (p) => <ItemNameCell product={p} /> },
  { key: 'type', header: 'Type', sortable: true, cell: (p) => <TypePill type={p.type} /> },
  { key: 'cost', header: 'Cost', sortable: true, cell: (p) => <MoneyText value={p.costPrice} /> },
  { key: 'price', header: 'Selling Price', sortable: true, cell: (p) => <MoneyText value={p.sellingPrice} /> },
  { key: 'stock', header: 'Stock', sortable: true, cell: (p) => <StockCell product={p} /> },
  { key: 'margin', header: 'Margin', sortable: true, cell: (p) => <MarginCell product={p} /> },
]

const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'name:asc', label: 'Name, A to Z' },
  { value: 'price:desc', label: 'Price, high to low' },
  { value: 'stock:asc', label: 'Stock, low to high' },
  { value: 'margin:desc', label: 'Margin, high to low' },
]

const searchText = (p: Product) => [p.name, p.category, p.sku, ...p.variants.map((v) => v.name)].filter(Boolean).join(' ')
const sortValue = (p: Product, key: string) =>
  key === 'name' ? p.name : key === 'type' ? p.type : key === 'cost' ? p.costPrice : key === 'price' ? p.sellingPrice : key === 'stock' ? productStock(p) : productMargin(p).amount

const EMPTY: Record<ProductStatus, { title: string; description: string }> = {
  active: { title: 'No items yet', description: 'Add the products you stock and the services you offer. They show up at the till straight away.' },
  draft: { title: 'No drafts', description: 'Items you save as a draft wait here until you publish them.' },
  archived: { title: 'Nothing archived', description: 'Items you stop selling move here. You can restore them whenever you like.' },
}

export function ItemsTable({ status, products, categories, loading, error, onRetry, actions, onAdd, onView, onEdit, onAdjust }: ItemsTableProps) {
  const [filters, setFilters] = useState<ItemFilters>(NO_FILTERS)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const rows = useMemo(
    () => products.filter((p) => (!filters.type || p.type === filters.type) && (!filters.category || p.category === filters.category) && (!filters.level || (p.type === 'product' && stockLevel(p) === filters.level))),
    [products, filters],
  )
  const list = useListState({ rows, searchText, sortValue })
  const chosen = products.filter((p) => selected.has(p.id))
  const clearSelection = () => setSelected(new Set())

  const chips: FilterChip[] = [
    filters.type && { id: 'type', label: filters.type === 'product' ? 'Products' : 'Services', onRemove: () => setFilters({ ...filters, type: null }) },
    filters.category && { id: 'category', label: filters.category, onRemove: () => setFilters({ ...filters, category: null }) },
    filters.level && { id: 'level', label: LEVEL_LABELS[filters.level], onRemove: () => setFilters({ ...filters, level: null }) },
  ].filter((chip): chip is FilterChip => Boolean(chip))
  const narrowed = chips.length > 0 || list.search.trim() !== ''

  const rowActions = (p: Product): RowAction[] => [
    { label: 'View details', icon: Eye, onSelect: () => onView(p) },
    { label: 'Edit item', icon: Pencil, onSelect: () => onEdit(p) },
    ...(p.status === 'draft' ? [{ label: 'Publish', icon: Send, onSelect: () => actions.publish(p) }] : []),
    ...(p.type === 'product' && p.status !== 'archived' ? [{ label: 'Adjust stock', icon: SlidersVertical, onSelect: () => onAdjust(p) }] : []),
    p.status === 'archived' ? { label: 'Restore', icon: ArchiveRestore, onSelect: () => actions.restore(p) } : { label: 'Archive', icon: Archive, onSelect: () => actions.askArchive(p) },
    { label: 'Delete', icon: Trash2, destructive: true, onSelect: () => actions.askDelete(p) },
  ]

  return (
    <div className="space-y-4">
      <ListToolbar
        search={list.search}
        onSearchChange={list.setSearch}
        searchPlaceholder="Search item or category"
        filterMenu={<ItemFilterMenu filters={filters} categories={categories} onChange={(next) => { setFilters(next); list.setPage(1) }} />}
        filterCount={chips.length}
        sortOptions={SORTS}
        sortValue={list.sort ? `${list.sort.key}:${list.sort.direction}` : 'newest'}
        sortLabel={list.sort ? undefined : 'Sort'}
        onSortChange={(value) => {
          const [key, direction] = value.split(':')
          list.setSort(value === 'newest' ? null : { key, direction: direction === 'desc' ? 'desc' : 'asc' })
        }}
        chips={chips}
        resultSummary={narrowed ? `${plural(list.total, 'item')}` : undefined}
        onClearAll={() => setFilters(NO_FILTERS)}
      />

      {chosen.length > 0 && (
        <div role="region" aria-label="Bulk actions" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary-soft px-4 py-2.5">
          <p className="text-[15px] font-semibold text-primary">{chosen.length} selected</p>
          <div className="flex flex-wrap items-center gap-2">
            {status === 'archived' ? (
              <Button variant="outline" size="sm" loading={actions.busy} onClick={() => actions.restoreMany(chosen)}><ArchiveRestore /> Restore</Button>
            ) : (
              <Button variant="outline" size="sm" onClick={() => actions.askBulkArchive(chosen)}><Archive /> Archive</Button>
            )}
            <Button variant="outline" size="sm" onClick={() => exportProducts(chosen, 'selected-items')}><Download /> Export</Button>
            <Button variant="ghost" size="sm" onClick={clearSelection}><X /> Clear</Button>
          </div>
        </div>
      )}

      <DataTable
        columns={COLUMNS}
        rows={list.pageRows}
        rowKey={(p) => p.id}
        sort={list.sort}
        onSortToggle={list.toggleSort}
        selection={{ selected, onChange: setSelected }}
        rowActions={rowActions}
        onRowClick={onView}
        loading={loading}
        error={error}
        onRetry={onRetry}
        minWidth={920}
        empty={
          narrowed ? (
            <EmptyState icon={Package} title="No items match" description="Try a different search, or clear the filters to see everything." action={<Button variant="outline" onClick={() => { setFilters(NO_FILTERS); list.setSearch('') }}>Clear search and filters</Button>} />
          ) : (
            <EmptyState icon={status === 'draft' ? FileText : status === 'archived' ? Archive : Package} title={EMPTY[status].title} description={EMPTY[status].description} action={status === 'archived' ? undefined : <Button onClick={onAdd}><Plus /> Add Item</Button>} />
          )
        }
      />
      <TablePagination page={list.page} pageCount={list.pageCount} pageSize={list.pageSize} total={list.total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} />
    </div>
  )
}
