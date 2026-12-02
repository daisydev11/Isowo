import { DropdownMenuCheckboxItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import type { ProductType, StockLevel } from '@/types'

export interface ItemFilters {
  type: ProductType | null
  category: string | null
  level: StockLevel | null
}

export const NO_FILTERS: ItemFilters = { type: null, category: null, level: null }
export const LEVEL_LABELS: Record<StockLevel, string> = { ok: 'In stock', low: 'Low stock', out: 'Out of stock' }

const TYPES: { value: ProductType; label: string }[] = [{ value: 'product', label: 'Products' }, { value: 'service', label: 'Services' }]
const LEVELS: StockLevel[] = ['ok', 'low', 'out']

/** Body of the Filters dropdown: one choice per group, click again to clear it. */
export function ItemFilterMenu({ filters, categories, onChange }: { filters: ItemFilters; categories: string[]; onChange: (next: ItemFilters) => void }) {
  const keepOpen = (event: Event) => event.preventDefault()
  return (
    <div className="scrollbar-thin max-h-[60vh] overflow-y-auto">
      <DropdownMenuLabel>Type</DropdownMenuLabel>
      {TYPES.map((type) => (
        <DropdownMenuCheckboxItem key={type.value} checked={filters.type === type.value} onSelect={keepOpen} onCheckedChange={(on) => onChange({ ...filters, type: on ? type.value : null })}>{type.label}</DropdownMenuCheckboxItem>
      ))}
      <DropdownMenuSeparator />
      <DropdownMenuLabel>Stock level</DropdownMenuLabel>
      {LEVELS.map((level) => (
        <DropdownMenuCheckboxItem key={level} checked={filters.level === level} onSelect={keepOpen} onCheckedChange={(on) => onChange({ ...filters, level: on ? level : null })}>{LEVEL_LABELS[level]}</DropdownMenuCheckboxItem>
      ))}
      {categories.length > 0 && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Category</DropdownMenuLabel>
          {categories.map((category) => (
            <DropdownMenuCheckboxItem key={category} checked={filters.category === category} onSelect={keepOpen} onCheckedChange={(on) => onChange({ ...filters, category: on ? category : null })}>{category}</DropdownMenuCheckboxItem>
          ))}
        </>
      )}
    </div>
  )
}
