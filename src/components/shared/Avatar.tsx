import { cn } from '@/utils/cn'
import { initials } from '@/utils/format'

export function Avatar({ name, size = 36, className }: { name: string; size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full border border-primary/20 bg-primary-soft font-semibold text-primary', className)}
    >
      {initials(name)}
    </span>
  )
}
