import { Command as CommandPrimitive } from 'cmdk'
import { Search } from 'lucide-react'
import * as React from 'react'
import { cn } from '@/utils/cn'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './dialog'

export const Command = React.forwardRef<React.ElementRef<typeof CommandPrimitive>, React.ComponentPropsWithoutRef<typeof CommandPrimitive>>(
  ({ className, ...props }, ref) => <CommandPrimitive ref={ref} className={cn('flex h-full w-full flex-col overflow-hidden rounded-2xl bg-background text-foreground', className)} {...props} />,
)
Command.displayName = 'Command'

export interface CommandDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: React.ReactNode
}

/** The ⌘K palette shell: a dialog pinned near the top of the screen. */
export function CommandDialog({ open, onOpenChange, title, children }: CommandDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent hideClose className="top-[18%] max-w-xl translate-y-0 overflow-hidden p-0 data-[state=open]:[animation:sm-fade-in_150ms_ease-out]">
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <DialogDescription className="sr-only">Type to search pages and actions.</DialogDescription>
        <Command>{children}</Command>
      </DialogContent>
    </Dialog>
  )
}

export const CommandInput = React.forwardRef<React.ElementRef<typeof CommandPrimitive.Input>, React.ComponentPropsWithoutRef<typeof CommandPrimitive.Input>>(
  ({ className, ...props }, ref) => (
    <div className="flex items-center gap-2.5 border-b border-border px-4">
      <Search className="size-[18px] shrink-0 text-muted-foreground" />
      <CommandPrimitive.Input ref={ref} className={cn('h-14 w-full bg-transparent text-base outline-none', className)} {...props} />
    </div>
  ),
)
CommandInput.displayName = 'CommandInput'

export const CommandList = React.forwardRef<React.ElementRef<typeof CommandPrimitive.List>, React.ComponentPropsWithoutRef<typeof CommandPrimitive.List>>(
  ({ className, ...props }, ref) => <CommandPrimitive.List ref={ref} className={cn('scrollbar-thin max-h-[min(380px,55vh)] overflow-y-auto p-2', className)} {...props} />,
)
CommandList.displayName = 'CommandList'

export function CommandEmpty(props: React.ComponentPropsWithoutRef<typeof CommandPrimitive.Empty>) {
  return <CommandPrimitive.Empty className="py-10 text-center text-sm text-muted-foreground" {...props} />
}

export function CommandGroup({ className, ...props }: React.ComponentPropsWithoutRef<typeof CommandPrimitive.Group>) {
  return (
    <CommandPrimitive.Group
      className={cn('[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.8px] [&_[cmdk-group-heading]]:text-muted-foreground', className)}
      {...props}
    />
  )
}

export const CommandItem = React.forwardRef<React.ElementRef<typeof CommandPrimitive.Item>, React.ComponentPropsWithoutRef<typeof CommandPrimitive.Item>>(
  ({ className, ...props }, ref) => (
    <CommandPrimitive.Item
      ref={ref}
      className={cn('flex cursor-default select-none items-center gap-3 rounded-lg px-2.5 py-2.5 text-[15px] outline-none data-[selected=true]:bg-muted [&_svg]:size-[18px] [&_svg]:shrink-0 [&_svg]:text-muted-foreground', className)}
      {...props}
    />
  ),
)
CommandItem.displayName = 'CommandItem'
