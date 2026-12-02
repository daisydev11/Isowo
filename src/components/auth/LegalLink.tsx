import { ExternalLink } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useHref } from 'react-router-dom'
import { cn } from '@/utils/cn'

export interface LegalLinkProps {
  to: string
  children: ReactNode
  /** Shows the small "opens in a new tab" icon. */
  external?: boolean
  className?: string
}

const MEMORY_ROUTER = import.meta.env.VITE_ROUTER === 'memory'

/**
 * An underlined policy link that opens in a new tab. In the self-contained
 * preview build there are no real URLs, so it navigates in place instead.
 */
export function LegalLink({ to, children, external, className }: LegalLinkProps) {
  const href = useHref(to)
  const classes = cn('inline-flex items-center gap-1 font-medium underline underline-offset-4 hover:text-primary', className)
  const icon = external ? <ExternalLink className="size-3.5" aria-label="(opens in a new tab)" /> : null
  if (MEMORY_ROUTER) return <Link to={to} className={classes}>{children}{icon}</Link>
  return <a href={href} target="_blank" rel="noreferrer" className={classes}>{children}{icon}</a>
}
