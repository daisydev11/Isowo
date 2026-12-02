import * as React from 'react'
import { cn } from '@/utils/cn'

/** Pulses on a 2s cycle while data loads. */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden className={cn('skeleton rounded-md bg-muted', className)} {...props} />
}
