import { ArrowLeft, CircleHelp } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Tooltip } from '@/components/ui/tooltip'
import { cn } from '@/utils/cn'

export interface PageHeaderProps {
  title: string
  /** Text for the help icon's tooltip. Leave out to hide the icon. */
  help?: string
  subtitle?: ReactNode
  /** Small uppercase line above the title (the dashboard greeting). */
  eyebrow?: string
  /** Pill shown beside the title, e.g. "Quick tour" or "{store} only". */
  badge?: ReactNode
  /** Buttons at the top right. Put the purple primary button last. */
  actions?: ReactNode
  back?: { label: string; to: string }
  className?: string
}

export function PageHeader({ title, help, subtitle, eyebrow, badge, actions, back, className }: PageHeaderProps) {
  return (
    <header className={cn('flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between', className)}>
      <div className="min-w-0">
        {back && (
          <Link to={back.to} className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> {back.label}
          </Link>
        )}
        {eyebrow && <p className="mb-1 text-[13px] font-medium uppercase tracking-[0.6px] text-muted-foreground">{eyebrow}</p>}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-page-title">{title}</h1>
          {help && (
            <Tooltip content={help}>
              <button type="button" aria-label={`About ${title}`} className="text-muted-foreground hover:text-foreground">
                <CircleHelp className="size-[18px]" />
              </button>
            </Tooltip>
          )}
          {badge}
        </div>
        {subtitle && <p className="mt-0.5 text-[15px] text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}
