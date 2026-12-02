import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/utils/cn'

export interface StatCardProps {
  label: string
  icon?: LucideIcon
  value: ReactNode
  caption?: ReactNode
  /**
   * `default` grey card; `warning` amber left border and amber value (Low Stock Items);
   * `highlight` soft purple card; `solid` filled purple card (Est. Take-Home Pay).
   */
  variant?: 'default' | 'warning' | 'highlight' | 'solid'
  loading?: boolean
  className?: string
}

export function StatCard({ label, icon: Icon, value, caption, variant = 'default', loading, className }: StatCardProps) {
  const solid = variant === 'solid'
  return (
    <div
      className={cn(
        'rounded-2xl border border-card-border bg-card p-5 sm:p-6',
        variant === 'warning' && 'border-l-4 border-l-warning',
        variant === 'highlight' && 'border-primary/20 bg-primary-soft',
        solid && 'border-primary bg-primary text-white',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className={cn('text-[15px]', solid ? 'text-white/85' : 'text-muted-foreground')}>{label}</p>
        {Icon && <Icon className={cn('size-[18px] shrink-0', solid ? 'text-white/85' : variant === 'warning' ? 'text-warning' : 'text-muted-foreground')} />}
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-8 w-28" />
      ) : (
        <p className={cn('tabular mt-2 break-words text-[26px] font-bold leading-8 tracking-[-0.4px]', variant === 'warning' && 'text-warning')}>{value}</p>
      )}
      {caption && <p className={cn('mt-1.5 text-[13px]', solid ? 'text-white/80' : 'text-muted-foreground')}>{caption}</p>}
    </div>
  )
}

/** Lays stat cards out in a responsive row. `columns` is the count at desktop width. */
export function StatGrid({ columns = 4, children, className }: { columns?: 2 | 3 | 4; children: ReactNode; className?: string }) {
  return (
    <div className={cn('grid gap-4', columns === 4 && 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4', columns === 3 && 'grid-cols-1 md:grid-cols-3', columns === 2 && 'grid-cols-1 md:grid-cols-2', className)}>
      {children}
    </div>
  )
}
