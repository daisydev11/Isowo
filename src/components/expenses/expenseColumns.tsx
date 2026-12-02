import { MoreHorizontal, Paperclip, Pencil, Trash2 } from 'lucide-react'
import { MoneyText, type DataTableColumn } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { PAYMENT_METHOD_LABELS, type ExpenseWithCategory } from '@/types'
import { formatDate } from '@/utils/format'

export interface ExpenseRowHandlers {
  onEdit: (expense: ExpenseWithCategory) => void
  onDelete: (expense: ExpenseWithCategory) => void
}

export const EXPENSE_SORT_OPTIONS = [
  { value: 'date:desc', label: 'Newest first' },
  { value: 'date:asc', label: 'Oldest first' },
  { value: 'amount:desc', label: 'Amount: high to low' },
  { value: 'amount:asc', label: 'Amount: low to high' },
  { value: 'description:asc', label: 'Description: A to Z' },
]

export function expenseSortValue(row: ExpenseWithCategory, key: string): string | number {
  switch (key) {
    case 'amount': return row.amount
    case 'description': return row.description.toLowerCase()
    case 'category': return row.categoryName.toLowerCase()
    case 'method': return PAYMENT_METHOD_LABELS[row.paymentMethod]
    default: return row.date
  }
}

export const expenseSearchText = (row: ExpenseWithCategory) => `${row.description} ${row.note ?? ''} ${row.categoryName}`

/** Date, Description, Category, Payment Method, Amount, Actions. */
export function expenseColumns({ onEdit, onDelete }: ExpenseRowHandlers): DataTableColumn<ExpenseWithCategory>[] {
  return [
    { key: 'date', header: 'Date', sortable: true, cell: (row) => <span className="tabular whitespace-nowrap">{formatDate(row.date)}</span> },
    {
      key: 'description', header: 'Description', sortable: true,
      cell: (row) => (
        <div className="min-w-[160px] max-w-[320px]">
          <p className="flex items-center gap-1.5 font-medium">
            <span className="truncate">{row.description}</span>
            {row.receiptUrl && <Paperclip aria-label="Has a receipt" className="size-3.5 shrink-0 text-muted-foreground" />}
          </p>
          {row.note && <p className="truncate text-[13px] text-muted-foreground">{row.note}</p>}
        </div>
      ),
    },
    { key: 'category', header: 'Category', sortable: true, cell: (row) => <Badge variant="primary" shape="pill">{row.categoryName}</Badge> },
    { key: 'method', header: 'Payment Method', sortable: true, cell: (row) => <span className="whitespace-nowrap text-muted-foreground">{PAYMENT_METHOD_LABELS[row.paymentMethod]}</span> },
    { key: 'amount', header: 'Amount', sortable: true, cell: (row) => <MoneyText value={row.amount} className="font-semibold" /> },
    {
      key: 'actions', header: 'Actions', className: 'w-24',
      cell: (row) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label={`Actions for ${row.description}`} className="inline-flex size-8 items-center justify-center rounded-md hover:bg-muted">
              <MoreHorizontal className="size-[18px]" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onSelect={() => onEdit(row)}><Pencil /> Edit expense</DropdownMenuItem>
            {row.receiptUrl && (
              <DropdownMenuItem asChild>
                <a href={row.receiptUrl} target="_blank" rel="noreferrer" download={row.receiptName ?? 'receipt'}><Paperclip /> Open receipt</a>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem destructive onSelect={() => onDelete(row)}><Trash2 /> Delete expense</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]
}
