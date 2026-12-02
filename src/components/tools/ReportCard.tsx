import type { ReactNode } from 'react'
import { MoneyText } from '@/components/shared'
import { Card } from '@/components/ui/card'
import { cn } from '@/utils/cn'

/** A titled card holding statement rows. */
export function ReportCard({ title, caption, action, children, className }: { title: string; caption?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={cn('min-w-0 p-5', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          {caption && <p className="mt-0.5 text-[13px] text-muted-foreground">{caption}</p>}
        </div>
        {action}
      </div>
      <div className="mt-3">{children}</div>
    </Card>
  )
}

export interface ReportRowProps {
  label: ReactNode
  value: number
  hint?: ReactNode
  /** `total` is bold with a top rule; `sub` is indented and grey. */
  tone?: 'default' | 'sub' | 'total'
  negative?: boolean
}

/** One line of a statement: label on the left, money on the right. */
export function ReportRow({ label, value, hint, tone = 'default', negative }: ReportRowProps) {
  return (
    <div className={cn('flex items-baseline justify-between gap-4 py-2.5 text-[15px]', tone === 'total' ? 'mt-1 border-t border-border font-semibold' : 'border-t border-border/60 first:border-t-0', tone === 'sub' && 'pl-4 text-sm text-muted-foreground')}>
      <span className="min-w-0">
        {label}
        {hint && <span className="mt-0.5 block text-[13px] font-normal text-muted-foreground">{hint}</span>}
      </span>
      <span className={cn('shrink-0', tone !== 'sub' && value < 0 && 'text-destructive dark:text-red-300')}>
        {negative && value > 0 ? '−' : ''}<MoneyText value={value} />
      </span>
    </div>
  )
}
