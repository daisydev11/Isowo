import { cva, type VariantProps } from 'class-variance-authority'
import * as React from 'react'
import { cn } from '@/utils/cn'

const badgeVariants = cva('inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold [&_svg]:size-3.5', {
  variants: {
    variant: {
      neutral: 'bg-muted text-foreground',
      outline: 'border border-card-border bg-background text-foreground',
      primary: 'bg-primary-soft text-primary',
      success: 'bg-success/15 text-success',
      warning: 'bg-warning/15 text-warning',
      danger: 'bg-destructive text-white',
      'danger-soft': 'bg-destructive/10 text-destructive dark:text-red-300',
    },
    shape: { rounded: '', pill: 'rounded-full px-2.5' },
  },
  defaultVariants: { variant: 'neutral', shape: 'rounded' },
})

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, shape, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, shape }), className)} {...props} />
}
