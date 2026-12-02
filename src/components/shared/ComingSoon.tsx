import { Hammer, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'
import { EmptyState } from './EmptyState'
import { PageHeader, type PageHeaderProps } from './PageHeader'

export interface ComingSoonProps extends Omit<PageHeaderProps, 'className'> {
  icon?: LucideIcon
  note?: ReactNode
}

/** Placeholder body for a page whose route exists but whose screen is still being built. */
export function ComingSoon({ icon = Hammer, note, ...header }: ComingSoonProps) {
  return (
    <div className="space-y-6">
      <PageHeader {...header} />
      <Card>
        <EmptyState icon={icon} title={`${header.title} is being built`} description={note ?? 'This screen is on its way. The menu, routes and data behind it are already in place.'} />
      </Card>
    </div>
  )
}
