import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/utils/cn'

export function StatCardsSkeleton({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('grid grid-cols-1 gap-4 sm:grid-cols-2', count >= 4 ? 'xl:grid-cols-4' : count === 3 ? 'md:grid-cols-3' : '', className)}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-2xl border border-card-border bg-card p-6">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-4 h-8 w-32" />
        </div>
      ))}
    </div>
  )
}

/** Placeholder rows for a table body. Use inside DataTable via its `loading` prop. */
export function TableRowsSkeleton({ rows = 5, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <>
      {Array.from({ length: rows }, (_, r) => (
        <tr key={r} className="border-t border-border">
          {Array.from({ length: columns }, (_, c) => (
            <td key={c} className="px-4 py-4">
              <Skeleton className={cn('h-4', c === 0 ? 'w-40' : 'w-20')} />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

export function CardSkeleton({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn('rounded-2xl border border-card-border bg-card p-6', className)}>
      <Skeleton className="h-5 w-36" />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn('mt-4 h-4', i % 2 ? 'w-2/3' : 'w-full')} />
      ))}
    </div>
  )
}

/** A whole list page while its first query loads. */
export function ListPageSkeleton() {
  return (
    <div className="space-y-6">
      <StatCardsSkeleton />
      <Skeleton className="h-11 w-full" />
      <CardSkeleton lines={5} />
    </div>
  )
}
