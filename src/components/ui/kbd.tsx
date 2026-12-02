import * as React from 'react'
import { cn } from '@/utils/cn'

/** Small grey keycap for shortcut hints. */
export function Kbd({ className, ...props }: React.HTMLAttributes<HTMLElement>) {
  return <kbd className={cn('inline-flex h-5 min-w-5 items-center justify-center rounded bg-muted px-1.5 font-sans text-[11px] font-medium text-muted-foreground', className)} {...props} />
}
