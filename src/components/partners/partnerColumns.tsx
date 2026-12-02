import type { BulkSpec } from '@/components/customers/BulkOperationsDialog'
import { optional, rules } from '@/components/customers/useFieldForm'
import { Avatar, type DataTableColumn } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { createPartner, type PartnerInput } from '@/services'
import type { Partner, PartnerKind } from '@/types'
import { formatDate } from '@/utils/format'

export const KIND_LABELS: Record<PartnerKind, string> = { supplier: 'Supplier', vendor: 'Vendor' }

export const partnerSortOptions = [
  { value: 'default', label: 'Newest first' },
  { value: 'name:asc', label: 'Name A to Z' },
  { value: 'kind:asc', label: 'Type' },
  { value: 'createdAt:asc', label: 'Oldest first' },
]

export function partnerSortValue(row: Partner, key: string): string | null {
  switch (key) {
    case 'name': return row.name
    case 'kind': return row.kind
    case 'contact': return row.phone ?? row.email ?? ''
    case 'address': return row.address ?? ''
    case 'createdAt': return row.createdAt
    default: return null
  }
}

export const partnerSearchText = (row: Partner) => [row.name, row.contactName, row.phone, row.email, row.address].filter(Boolean).join(' ')

const dash = <span className="text-muted-foreground">-</span>

export const partnerColumns: DataTableColumn<Partner>[] = [
  {
    key: 'name', header: 'Partner', sortable: true,
    cell: (row) => (
      <div className="flex items-center gap-3">
        <Avatar name={row.name} />
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold leading-5">{row.name}</p>
          <p className="truncate text-[13px] text-muted-foreground">{row.contactName ?? 'No contact person'}</p>
        </div>
      </div>
    ),
  },
  { key: 'kind', header: 'Type', sortable: true, cell: (row) => <Badge variant={row.kind === 'supplier' ? 'primary' : 'outline'} shape="pill">{KIND_LABELS[row.kind]}</Badge> },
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
  { key: 'address', header: 'Address', sortable: true, cell: (row) => (row.address ? <span className="line-clamp-2 max-w-[220px]">{row.address}</span> : dash) },
  { key: 'createdAt', header: 'Added', sortable: true, cell: (row) => <span className="whitespace-nowrap">{formatDate(row.createdAt)}</span> },
]

export const partnerBulkSpec: BulkSpec<Partner, PartnerInput> = {
  noun: 'partner',
  resourceType: 'Partner',
  fileName: 'isowo-partners',
  headers: ['Name', 'Type', 'Contact person', 'Phone', 'Email', 'Address', 'Notes'],
  required: ['Name'],
  toCells: (p) => [p.name, KIND_LABELS[p.kind], p.contactName, p.phone, p.email, p.address, p.notes],
  exampleRow: ['Greenfield Wholesale Ltd', 'Supplier', 'Emeka Obi', '+234 803 555 0100', 'orders@example.com', 'Shop 14, Trade Fair Complex', 'Delivers on Tuesdays'],
  toInput: (cells) => {
    if (!cells.Name) return 'Name is empty.'
    const kind = (cells.Type || 'supplier').toLowerCase()
    if (kind !== 'supplier' && kind !== 'vendor') return `Type "${cells.Type}" should be Supplier or Vendor.`
    if (rules.email(cells.Email)) return `"${cells.Email}" is not a valid email address.`
    if (rules.phone(cells.Phone)) return `"${cells.Phone}" is not a valid phone number.`
    return { name: cells.Name, kind, contactName: optional(cells['Contact person']), phone: optional(cells.Phone), email: optional(cells.Email), address: optional(cells.Address), notes: optional(cells.Notes) }
  },
  save: createPartner,
}
