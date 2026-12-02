import { CircleAlert, RotateCw, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'

export interface EmptyStateProps {
  icon: LucideIcon
  title: string
  /** One or two lines of guidance. */
  description?: ReactNode
  /** Usually a Button. */
  action?: ReactNode
  /** `compact` suits small cards; the default suits a table body. */
  size?: 'default' | 'compact'
  className?: string
}

/** Icon tile, title, guidance and an action. */
export function EmptyState({ icon: Icon, title, description, action, size = 'default', className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center px-6 text-center', size === 'compact' ? 'py-8' : 'py-16', className)}>
      <span className="flex size-14 items-center justify-center rounded-xl border border-primary/15 bg-primary-soft text-primary">
        <Icon className="size-6" />
      </span>
      <h3 className="mt-4 text-base font-semibold">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-[13px] leading-5 text-muted-foreground">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export interface ErrorStateProps {
  title?: string
  message?: string
  onRetry?: () => void
  className?: string
}

/** Shown when a query fails. Always offers a retry. */
export function ErrorState({ title = 'We could not load this', message = 'Check your connection and try again.', onRetry, className }: ErrorStateProps) {
  return (
    <div role="alert" className={cn('flex flex-col items-center px-6 py-14 text-center', className)}>
      <span className="flex size-14 items-center justify-center rounded-xl bg-destructive/10 text-destructive dark:text-red-300">
        <CircleAlert className="size-6" />
      </span>
      <h3 className="mt-4 text-base font-semibold">{title}</h3>
      <p className="mt-1.5 max-w-sm text-[13px] leading-5 text-muted-foreground">{message}</p>
      {onRetry && (
        <Button variant="outline" className="mt-5" onClick={onRetry}>
          <RotateCw /> Try again
        </Button>
      )}
    </div>
  )
}
