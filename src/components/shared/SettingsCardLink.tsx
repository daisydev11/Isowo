import { ChevronRight, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { cn } from '@/utils/cn'

export interface SettingsCardLinkProps {
  title: string
  description: string
  to: string
  icon: LucideIcon
  /** Shows a chevron at the right (the large landing cards). */
  chevron?: boolean
  className?: string
}

/** A settings tile: soft purple icon tile, title and one line. */
export function SettingsCardLink({ title, description, to, icon: Icon, chevron, className }: SettingsCardLinkProps) {
  return (
    <Link to={to} className={cn('flex items-start gap-4 rounded-2xl border border-card-border bg-card p-5 transition-colors duration-150 hover:border-primary/40 hover:bg-primary-soft/40', className)}>
      <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"><Icon className="size-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold leading-6">{title}</span>
        <span className="block text-[13px] leading-5 text-muted-foreground">{description}</span>
      </span>
      {chevron && <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" />}
    </Link>
  )
}
