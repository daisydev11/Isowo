import { ArrowUpDown, Search, SlidersHorizontal, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { cn } from '@/utils/cn'

export interface FilterChip {
  id: string
  label: string
  onRemove: () => void
}

export interface SortOption {
  value: string
  label: string
}

export interface ListToolbarProps {
  search: string
  onSearchChange: (value: string) => void
  searchPlaceholder?: string
  /** Menu items for the Filters dropdown (DropdownMenuCheckboxItem, DropdownMenuItem, labels). */
  filterMenu?: ReactNode
  /** Number of active filters: shown as "Filters · 1" and tints the button. */
  filterCount?: number
  sortOptions?: SortOption[]
  sortValue?: string
  onSortChange?: (value: string) => void
  /** Overrides the Sort button text, e.g. "Newest". Defaults to the chosen option or "Sort". */
  sortLabel?: string
  /** Active filters shown as removable chips under the toolbar. */
  chips?: FilterChip[]
  /** Right-hand text on the chip row, e.g. "3 expenses". */
  resultSummary?: string
  onClearAll?: () => void
  className?: string
}

const toolbarButton =
  'ripple-host flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-card-border bg-card px-4 text-[15px] font-medium transition-colors duration-150 hover:bg-muted/70'

/** Search, Filters and Sort in three equal columns, with the active filter chips beneath. */
export function ListToolbar(props: ListToolbarProps) {
  const { search, onSearchChange, searchPlaceholder = 'Search', filterMenu, filterCount = 0, sortOptions, sortValue, onSortChange, sortLabel, chips, resultSummary, onClearAll, className } = props
  const currentSort = sortOptions?.find((o) => o.value === sortValue)
  return (
    <div className={cn('space-y-3', className)}>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        <div className="col-span-2 md:col-span-1">
          <Input value={search} onChange={(e) => onSearchChange(e.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} leading={<Search />} type="search" />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild disabled={!filterMenu}>
            <button type="button" className={cn(toolbarButton, filterCount > 0 && 'border-primary/30 bg-primary-soft text-primary', !filterMenu && 'opacity-60')}>
              <SlidersHorizontal className="size-[18px]" />
              Filters{filterCount > 0 && <span className="tabular"> · {filterCount}</span>}
            </button>
          </DropdownMenuTrigger>
          {filterMenu && <DropdownMenuContent align="start" className="w-64">{filterMenu}</DropdownMenuContent>}
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger asChild disabled={!sortOptions?.length}>
            <button type="button" className={cn(toolbarButton, !sortOptions?.length && 'opacity-60')}>
              <ArrowUpDown className="size-[18px]" />
              {sortLabel ?? currentSort?.label ?? 'Sort'}
            </button>
          </DropdownMenuTrigger>
          {sortOptions && sortOptions.length > 0 && (
            <DropdownMenuContent className="w-56">
              {sortOptions.map((option) => (
                <DropdownMenuCheckboxItem key={option.value} checked={option.value === sortValue} onCheckedChange={() => onSortChange?.(option.value)}>
                  {option.label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          )}
        </DropdownMenu>
      </div>
      {((chips && chips.length > 0) || resultSummary) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {chips?.map((chip) => (
              <span key={chip.id} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-input/60 bg-background pl-3 pr-1.5 text-[13px] font-medium">
                {chip.label}
                <button type="button" onClick={chip.onRemove} aria-label={`Remove filter ${chip.label}`} className="flex size-5 items-center justify-center rounded-full hover:bg-muted">
                  <X className="size-3.5" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex items-center gap-3 text-[13px] text-muted-foreground">
            {resultSummary && <span>{resultSummary}</span>}
            {onClearAll && chips && chips.length > 0 && (
              <button type="button" onClick={onClearAll} className="font-semibold text-primary hover:underline">Clear all</button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
