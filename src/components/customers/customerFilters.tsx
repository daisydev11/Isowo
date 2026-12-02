import type { FilterChip } from '@/components/shared'
import { DropdownMenuCheckboxItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import type { CustomerWithStats } from '@/types'

export interface CustomerFilters {
  tags: string[]
  purchases: 'any' | 'yes' | 'no'
  owing: boolean
  quiet: boolean
}

export const NO_FILTERS: CustomerFilters = { tags: [], purchases: 'any', owing: false, quiet: false }

const THIRTY_DAYS = 30 * 86_400_000

export function applyCustomerFilters(rows: CustomerWithStats[], filters: CustomerFilters): CustomerWithStats[] {
  const cutoff = new Date(Date.now() - THIRTY_DAYS).toISOString()
  return rows.filter((row) => {
    if (filters.tags.length > 0 && !filters.tags.includes(row.tag ?? '')) return false
    if (filters.purchases === 'yes' && row.visits === 0) return false
    if (filters.purchases === 'no' && row.visits > 0) return false
    if (filters.owing && row.balanceOwed <= 0) return false
    if (filters.quiet && row.lastVisit && row.lastVisit >= cutoff) return false
    return true
  })
}

export const distinctTags = (rows: CustomerWithStats[]) => [...new Set(rows.map((row) => row.tag).filter((tag): tag is string => Boolean(tag)))].sort()

export function customerFilterChips(filters: CustomerFilters, onChange: (next: CustomerFilters) => void): FilterChip[] {
  const chips: FilterChip[] = filters.tags.map((tag) => ({ id: `tag-${tag}`, label: `Tag: ${tag}`, onRemove: () => onChange({ ...filters, tags: filters.tags.filter((t) => t !== tag) }) }))
  if (filters.purchases !== 'any') chips.push({ id: 'purchases', label: filters.purchases === 'yes' ? 'Has purchases' : 'No purchases yet', onRemove: () => onChange({ ...filters, purchases: 'any' }) })
  if (filters.owing) chips.push({ id: 'owing', label: 'Owes a balance', onRemove: () => onChange({ ...filters, owing: false }) })
  if (filters.quiet) chips.push({ id: 'quiet', label: 'No visit in 30 days', onRemove: () => onChange({ ...filters, quiet: false }) })
  return chips
}

/** Items for the Filters dropdown. The menu stays open while boxes are ticked. */
export function CustomerFilterMenu({ filters, onChange, tags }: { filters: CustomerFilters; onChange: (next: CustomerFilters) => void; tags: string[] }) {
  const keepOpen = (event: Event) => event.preventDefault()
  const toggleTag = (tag: string) => onChange({ ...filters, tags: filters.tags.includes(tag) ? filters.tags.filter((t) => t !== tag) : [...filters.tags, tag] })
  return (
    <>
      <DropdownMenuLabel>Purchases</DropdownMenuLabel>
      <DropdownMenuCheckboxItem onSelect={keepOpen} checked={filters.purchases === 'yes'} onCheckedChange={(on) => onChange({ ...filters, purchases: on ? 'yes' : 'any' })}>Has purchases</DropdownMenuCheckboxItem>
      <DropdownMenuCheckboxItem onSelect={keepOpen} checked={filters.purchases === 'no'} onCheckedChange={(on) => onChange({ ...filters, purchases: on ? 'no' : 'any' })}>No purchases yet</DropdownMenuCheckboxItem>
      <DropdownMenuCheckboxItem onSelect={keepOpen} checked={filters.owing} onCheckedChange={(on) => onChange({ ...filters, owing: Boolean(on) })}>Owes a balance</DropdownMenuCheckboxItem>
      <DropdownMenuCheckboxItem onSelect={keepOpen} checked={filters.quiet} onCheckedChange={(on) => onChange({ ...filters, quiet: Boolean(on) })}>No visit in 30 days</DropdownMenuCheckboxItem>
      <DropdownMenuSeparator />
      <DropdownMenuLabel>Tag</DropdownMenuLabel>
      {tags.length === 0 && <p className="px-2.5 py-2 text-[13px] text-muted-foreground">No tags yet. Add one when you edit a customer.</p>}
      {tags.map((tag) => (
        <DropdownMenuCheckboxItem key={tag} onSelect={keepOpen} checked={filters.tags.includes(tag)} onCheckedChange={() => toggleTag(tag)}>{tag}</DropdownMenuCheckboxItem>
      ))}
    </>
  )
}
