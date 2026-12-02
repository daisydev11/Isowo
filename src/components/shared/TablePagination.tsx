import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/utils/cn'

export interface TablePaginationProps {
  page: number
  pageCount: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
  pageSizes?: number[]
  className?: string
}

function PageButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-9 items-center justify-center rounded-lg border border-card-border bg-background transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
    >
      {children}
    </button>
  )
}

/** "Showing 1 to N of N entries", the ROWS dropdown, and first / previous / "Page 1 of 2" / next / last. */
export function TablePagination({ page, pageCount, pageSize, total, onPageChange, onPageSizeChange, pageSizes = [10, 25, 50], className }: TablePaginationProps) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-3', className)}>
      <div className="flex flex-wrap items-center gap-4 text-[13px] text-muted-foreground">
        <span className="tabular">Showing {from} to {to} of {total} entries</span>
        <span className="flex items-center gap-2">
          <span className="text-xs font-semibold tracking-[0.6px] text-foreground">ROWS:</span>
          <Select value={String(pageSize)} onValueChange={(value) => onPageSizeChange(Number(value))}>
            <SelectTrigger fieldSize="sm" className="w-[72px]" aria-label="Rows per page"><SelectValue /></SelectTrigger>
            <SelectContent>
              {pageSizes.map((size) => <SelectItem key={size} value={String(size)}>{size}</SelectItem>)}
            </SelectContent>
          </Select>
        </span>
      </div>
      {pageCount > 1 && (
        <div className="flex items-center gap-1.5">
          <PageButton label="First page" disabled={page <= 1} onClick={() => onPageChange(1)}><ChevronsLeft className="size-4" /></PageButton>
          <PageButton label="Previous page" disabled={page <= 1} onClick={() => onPageChange(page - 1)}><ChevronLeft className="size-4" /></PageButton>
          <span className="tabular px-2.5 text-[13px] font-semibold">Page {page} of {pageCount}</span>
          <PageButton label="Next page" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}><ChevronRight className="size-4" /></PageButton>
          <PageButton label="Last page" disabled={page >= pageCount} onClick={() => onPageChange(pageCount)}><ChevronsRight className="size-4" /></PageButton>
        </div>
      )}
    </div>
  )
}
