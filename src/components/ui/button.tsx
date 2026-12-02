import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import * as React from 'react'
import { cn } from '@/utils/cn'

const buttonVariants = cva(
  'ripple-host inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-[18px] [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
        outline: 'border border-card-border bg-background text-foreground hover:bg-muted/60 dark:border-border',
        secondary: 'bg-muted text-foreground hover:bg-muted/70',
        ghost: 'text-foreground hover:bg-muted/70',
        destructive: 'bg-destructive text-white hover:bg-destructive/90',
        link: 'h-auto rounded-none p-0 text-primary underline-offset-4 hover:underline',
        dark: 'bg-panel text-white hover:bg-panel/90',
      },
      size: {
        default: 'h-10 px-4 text-[15px]',
        sm: 'h-9 px-3 text-sm',
        lg: 'h-12 px-6 text-base',
        icon: 'h-10 w-10',
        'icon-sm': 'h-8 w-8',
      },
    },
    defaultVariants: { variant: 'primary', size: 'default' },
  },
)

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean
  /** Shows a spinner and blocks clicks. */
  loading?: boolean
  /** Looks washed out but still takes clicks, e.g. a submit button on an incomplete form. */
  faded?: boolean
}

/** Draws a ripple from the press point. Works for real buttons and `asChild` links alike. */
function spawnRipple(event: React.PointerEvent<HTMLElement>) {
  const host = event.currentTarget
  const rect = host.getBoundingClientRect()
  const size = Math.max(rect.width, rect.height) * 2
  const ripple = document.createElement('span')
  ripple.className = 'ripple'
  ripple.style.width = ripple.style.height = `${size}px`
  ripple.style.left = `${event.clientX - rect.left - size / 2}px`
  ripple.style.top = `${event.clientY - rect.top - size / 2}px`
  ripple.addEventListener('animationend', () => ripple.remove())
  host.appendChild(ripple)
  window.setTimeout(() => ripple.remove(), 600)
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, faded = false, disabled, children, onPointerDown, type, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : (type ?? 'button')}
        className={cn(buttonVariants({ variant, size }), faded && 'opacity-60', className)}
        disabled={asChild ? undefined : disabled || loading}
        aria-busy={loading || undefined}
        onPointerDown={(event: React.PointerEvent<HTMLButtonElement>) => {
          if (variant !== 'link') spawnRipple(event)
          onPointerDown?.(event)
        }}
        {...props}
      >
        {asChild ? children : (
          <>
            {loading && <Loader2 className="spinner" aria-hidden />}
            {children}
          </>
        )}
      </Comp>
    )
  },
)
Button.displayName = 'Button'

export { buttonVariants }
