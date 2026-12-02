import type { FormEvent, ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/utils/cn'

export interface SlideOverProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  children: ReactNode
  /** When given, the body is wrapped in a form and the footer shows Cancel and a submit button. */
  onSubmit?: () => void
  submitLabel?: string
  submitting?: boolean
  /** Fades the submit button until the form is ready, without disabling it. */
  submitFaded?: boolean
  /** Replaces the default footer. */
  footer?: ReactNode
  /** 440px by default; `wide` is 560px for longer forms such as Add Item. */
  wide?: boolean
}

/**
 * The right-side slide-in panel used for every Add and Edit form.
 * Header stays put, the body scrolls, the footer stays put.
 */
export function SlideOver({ open, onOpenChange, title, description, children, onSubmit, submitLabel = 'Save', submitting, submitFaded, footer, wide }: SlideOverProps) {
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit?.()
  }
  const body = (
    <>
      <div className="border-b border-border px-6 pb-4 pt-6 pr-14">
        <SheetTitle className="text-xl font-semibold leading-7">{title}</SheetTitle>
        {description ? <SheetDescription className="mt-1 text-sm text-muted-foreground">{description}</SheetDescription> : <SheetDescription className="sr-only">{title}</SheetDescription>}
      </div>
      <div className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-6 py-5">{children}</div>
      {(footer || onSubmit) && (
        <div className="flex flex-col-reverse gap-2 border-t border-border px-6 py-4 sm:flex-row sm:justify-end">
          {footer ?? (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" loading={submitting} faded={submitFaded}>{submitLabel}</Button>
            </>
          )}
        </div>
      )}
    </>
  )
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className={cn(wide && 'max-w-[560px]')}>
        {onSubmit ? <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">{body}</form> : body}
      </SheetContent>
    </Sheet>
  )
}
