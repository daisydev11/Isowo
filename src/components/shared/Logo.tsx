import { cn } from '@/utils/cn'

export interface LogoProps {
  /** `light` is for dark panels: white wordmark. */
  tone?: 'default' | 'light'
  size?: 'sm' | 'md' | 'lg'
  caption?: string
  className?: string
}

const SIZES = { sm: { mark: 24, text: 'text-[17px]' }, md: { mark: 30, text: 'text-[21px]' }, lg: { mark: 36, text: 'text-[26px]' } }

/** The Isowo mark: three staggered shelves and a counter dot on a purple tile. */
export function LogoMark({ size = 30, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden className={cn('shrink-0', className)}>
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <rect x="12" y="7.5" width="13" height="4.5" rx="2.25" fill="#fff" fillOpacity="0.62" />
      <rect x="7" y="13.75" width="18" height="4.5" rx="2.25" fill="#fff" />
      <rect x="7" y="20" width="11.5" height="4.5" rx="2.25" fill="#fff" fillOpacity="0.62" />
      <circle cx="22.75" cy="22.25" r="2.25" fill="#fff" />
    </svg>
  )
}

export function Logo({ tone = 'default', size = 'md', caption, className }: LogoProps) {
  const s = SIZES[size]
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark size={s.mark} />
      <span className="flex flex-col leading-none">
        <span className={cn('font-bold tracking-[-0.6px]', s.text, tone === 'light' ? 'text-white' : 'text-foreground')}>Isowo</span>
        {caption && <span className="mt-1 text-xs font-medium text-muted-foreground">{caption}</span>}
      </span>
    </span>
  )
}
