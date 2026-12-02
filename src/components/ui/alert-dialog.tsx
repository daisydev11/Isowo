import * as AlertPrimitive from '@radix-ui/react-alert-dialog'
import * as React from 'react'
import { cn } from '@/utils/cn'

export const AlertDialog = AlertPrimitive.Root
export const AlertDialogTrigger = AlertPrimitive.Trigger
export const AlertDialogAction = AlertPrimitive.Action
export const AlertDialogCancel = AlertPrimitive.Cancel

export const AlertDialogContent = React.forwardRef<React.ElementRef<typeof AlertPrimitive.Content>, React.ComponentPropsWithoutRef<typeof AlertPrimitive.Content>>(
  ({ className, ...props }, ref) => (
    <AlertPrimitive.Portal>
      <AlertPrimitive.Overlay className="overlay-fade fixed inset-0 z-[60] bg-black/60" />
      <AlertPrimitive.Content
        ref={ref}
        className={cn(
          'dialog-pop fixed left-1/2 top-1/2 z-[60] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-card-border bg-background p-6 shadow-xl focus:outline-none',
          className,
        )}
        {...props}
      />
    </AlertPrimitive.Portal>
  ),
)
AlertDialogContent.displayName = 'AlertDialogContent'

export const AlertDialogTitle = React.forwardRef<React.ElementRef<typeof AlertPrimitive.Title>, React.ComponentPropsWithoutRef<typeof AlertPrimitive.Title>>(
  ({ className, ...props }, ref) => <AlertPrimitive.Title ref={ref} className={cn('text-lg font-semibold leading-6', className)} {...props} />,
)
AlertDialogTitle.displayName = 'AlertDialogTitle'

export const AlertDialogDescription = React.forwardRef<React.ElementRef<typeof AlertPrimitive.Description>, React.ComponentPropsWithoutRef<typeof AlertPrimitive.Description>>(
  ({ className, ...props }, ref) => <AlertPrimitive.Description ref={ref} className={cn('mt-2 text-sm text-muted-foreground', className)} {...props} />,
)
AlertDialogDescription.displayName = 'AlertDialogDescription'
