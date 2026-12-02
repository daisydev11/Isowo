import { ArrowUpDown, ArrowDown, ArrowUp, MoreHorizontal, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import type { SortState } from '@/types'
import { cn } from '@/utils/cn'
import { ErrorState } from './EmptyState'
import { TableRowsSkeleton } from './Skeletons'

export interface DataTableColumn<T> {
  /** Also the sort key passed to onSortToggle. */
  key: string
  header: string
  cell: (row: T) => ReactNode
  sortable?: boolean
  align?: 'left' | 'right'
  /** Hide the column below this breakpoint to keep narrow screens readable. */
  hideBelow?: 'sm' | 'md' | 'lg'
  className?: string
}

export interface RowAction {
  label: string
  icon?: LucideIcon
  onSelect: () => void
  destructive?: boolean
  disabled?: boolean
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[]
  rows: T[]
  rowKey: (row: T) => string
  sort?: SortState | null
  onSortToggle?: (key: string) => void
  /** Adds the checkbox column. */
  selection?: { selected: Set<string>; onChange: (selected: Set<string>) => void }
  /** Items for the three-dot menu at the end of each row. Return [] to hide it for a row. */
  rowActions?: (row: T) => RowAction[]
  onRowClick?: (row: T) => void
  loading?: boolean
  error?: unknown
  onRetry?: () => void
  /** Rendered in place of the body when there are no rows (an EmptyState). */
  empty?: ReactNode
  /** Minimum table width before the card scrolls sideways. */
  minWidth?: number
  className?: string
}

const HIDE = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell' }

function SortIcon({ active }: { active: 'asc' | 'desc' | null }) {
  if (active === 'asc') return <ArrowUp className="size-3.5 text-primary" />
  if (active === 'desc') return <ArrowDown className="size-3.5 text-primary" />
  return <ArrowUpDown className="size-3.5 text-muted-foreground/70" />
}

/**
 * The list-page table: a rounded card with sortable headers, an optional
 * checkbox column and a three-dot row menu. On narrow screens the table
 * scrolls sideways inside its card, so the page itself never does.
 */
export function DataTable<T>(props: DataTableProps<T>) {
  const { columns, rows, rowKey, sort, onSortToggle, selection, rowActions, onRowClick, loading, error, onRetry, empty, minWidth = 720, className } = props
  const span = columns.length + (selection ? 1 : 0) + (rowActions ? 1 : 0)
  const keys = rows.map(rowKey)
  const allSelected = selection ? keys.length > 0 && keys.every((k) => selection.selected.has(k)) : false
  const someSelected = selection ? keys.some((k) => selection.selected.has(k)) : false

  const toggleAll = () => {
    if (!selection) return
    const next = new Set(selection.selected)
    keys.forEach((k) => (allSelected ? next.delete(k) : next.add(k)))
    selection.onChange(next)
  }
  const toggleRow = (key: string) => {
    if (!selection) return
    const next = new Set(selection.selected)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    selection.onChange(next)
  }

  return (
    <div className={cn('overflow-hidden rounded-2xl border border-card-border bg-card', className)}>
      <div className="scrollbar-thin overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm" style={{ minWidth }}>
          <thead>
            <tr className="bg-muted/50">
              {selection && (
                <th scope="col" className="w-12 py-3 pl-5 pr-1">
                  <Checkbox aria-label="Select all rows" checked={allSelected ? true : someSelected ? 'indeterminate' : false} onCheckedChange={toggleAll} />
                </th>
              )}
              {columns.map((column) => {
                const active = sort?.key === column.key ? sort.direction : null
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={active === 'asc' ? 'ascending' : active === 'desc' ? 'descending' : undefined}
                    className={cn('whitespace-nowrap px-4 py-3 text-[13px] font-semibold text-foreground first:pl-5', column.align === 'right' && 'text-right', column.hideBelow && HIDE[column.hideBelow], column.className)}
                  >
                    {column.sortable && onSortToggle ? (
                      <button type="button" onClick={() => onSortToggle(column.key)} className="inline-flex items-center gap-1.5 hover:text-primary">
                        {column.header}
                        <SortIcon active={active} />
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                )
              })}
              {rowActions && (
                <th scope="col" className="w-14 px-4 py-3 text-right">
                  <span className="sr-only">Row actions</span>
                  <ArrowUpDown aria-hidden className="ml-auto size-3.5 text-muted-foreground/70" />
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <TableRowsSkeleton columns={span} />
            ) : error ? (
              <tr><td colSpan={span}><ErrorState onRetry={onRetry} /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={span}>{empty}</td></tr>
            ) : (
              rows.map((row) => {
                const key = rowKey(row)
                const actions = rowActions?.(row) ?? []
                return (
                  <tr
                    key={key}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn('border-t border-border transition-colors duration-150', onRowClick && 'cursor-pointer hover:bg-muted/40', selection?.selected.has(key) && 'bg-primary-soft/60')}
                  >
                    {selection && (
                      <td className="py-3.5 pl-5 pr-1" onClick={(e) => e.stopPropagation()}>
                        <Checkbox aria-label="Select row" checked={selection.selected.has(key)} onCheckedChange={() => toggleRow(key)} />
                      </td>
                    )}
                    {columns.map((column) => (
                      <td key={column.key} className={cn('px-4 py-3.5 align-middle first:pl-5', column.align === 'right' && 'text-right', column.hideBelow && HIDE[column.hideBelow], column.className)}>
                        {column.cell(row)}
                      </td>
                    ))}
                    {rowActions && (
                      <td className="px-4 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                        {actions.length > 0 && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button type="button" aria-label="Row actions" className="inline-flex size-8 items-center justify-center rounded-md hover:bg-muted">
                                <MoreHorizontal className="size-[18px]" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent>
                              {actions.map((action) => (
                                <DropdownMenuItem key={action.label} destructive={action.destructive} disabled={action.disabled} onSelect={action.onSelect}>
                                  {action.icon && <action.icon />}
                                  {action.label}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </td>
                    )}
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
