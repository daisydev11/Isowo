import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-eyebrow uppercase text-primary', className)}>{children}</p>
}

export function SectionTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn('mt-3 max-w-[900px] text-display-sm text-ink md:text-[46px] md:leading-[50px] md:tracking-[-1.4px] xl:text-display', className)}>{children}</h2>
}

export interface SectionProps {
  id?: string
  children: ReactNode
  className?: string
  /** Draws the hairline divider used between white sections. */
  divider?: boolean
}

/** A full-width band with the site's 1216px content column. */
export function Section({ id, children, className, divider = true }: SectionProps) {
  return (
    <section id={id} className={cn('scroll-mt-[74px]', divider && 'border-t border-[#E9E7EE]', className)}>
      <div className="mx-auto max-w-[1264px] px-5 py-16 sm:px-6 md:py-24">{children}</div>
    </section>
  )
}
