import { MapPin } from 'lucide-react'
import { Avatar, MoneyText, type DataTableColumn } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import type { CustomerWithStats } from '@/types'
import { formatDate } from '@/utils/format'

export const customerSortOptions = [
  { value: 'default', label: 'Newest first' },
  { value: 'name:asc', label: 'Name A to Z' },
  { value: 'totalSpend:desc', label: 'Highest spend' },
  { value: 'lastVisit:desc', label: 'Most recent visit' },
  { value: 'visits:desc', label: 'Most visits' },
]

export function customerSortValue(row: CustomerWithStats, key: string): string | number | null {
  switch (key) {
    case 'name': return row.name
    case 'contact': return row.phone ?? row.email ?? ''
    case 'address': return row.address ?? ''
    case 'totalSpend': return row.totalSpend
    case 'visits': return row.visits
    case 'lastVisit': return row.lastVisit ?? ''
    default: return null
  }
}

export const customerSearchText = (row: CustomerWithStats) => [row.name, row.code, row.phone, row.email, row.tag].filter(Boolean).join(' ')

const dash = <span className="text-muted-foreground">-</span>

export function customerColumns(onAddAddress: (row: CustomerWithStats) => void): DataTableColumn<CustomerWithStats>[] {
  return [
    {
      key: 'name', header: 'Customer', sortable: true,
      cell: (row) => (
        <div className="flex items-center gap-3">
          <Avatar name={row.name} />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold leading-5">{row.name}</p>
            <p className="tabular text-[13px] text-muted-foreground">{row.code}</p>
          </div>
          {(row.tag || row.isWalkIn) && <Badge variant="outline" shape="pill" className="ml-1 font-medium">{row.isWalkIn ? 'Walk-in' : row.tag}</Badge>}
        </div>
      ),
    },
    {
      key: 'contact', header: 'Contact', sortable: true,
      cell: (row) =>
        row.phone || row.email ? (
          <div className="min-w-0">
            <p className="tabular whitespace-nowrap">{row.phone ?? row.email}</p>
            {row.phone && row.email && <p className="max-w-[200px] truncate text-[13px] text-muted-foreground">{row.email}</p>}
          </div>
        ) : dash,
    },
    {
      key: 'address', header: 'Address', sortable: true,
      cell: (row) =>
        row.address ? (
          <span className="line-clamp-2 max-w-[220px]">{row.address}</span>
        ) : row.archived ? dash : (
          <button type="button" onClick={(event) => { event.stopPropagation(); onAddAddress(row) }} className="inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground hover:text-primary">
            <MapPin className="size-4" /> Add address
          </button>
        ),
    },
    { key: 'totalSpend', header: 'Total spend', sortable: true, cell: (row) => <MoneyText value={row.totalSpend} /> },
    { key: 'lastVisit', header: 'Last visit', sortable: true, cell: (row) => (row.lastVisit ? <span className="whitespace-nowrap">{formatDate(row.lastVisit)}</span> : dash) },
  ]
}
