import type { ReactNode } from 'react'
import { Label } from '@/components/ui/label'
import { cn } from '@/utils/cn'

export interface FormFieldProps {
  label: ReactNode
  /** id of the input, so the label focuses it and the error is announced. */
  htmlFor: string
  error?: string | null
  hint?: ReactNode
  children: ReactNode
  className?: string
}

/** Label, control, then a red error or grey hint underneath. The error element id is `${htmlFor}-error`. */
export function FormField({ label, htmlFor, error, hint, children, className }: FormFieldProps) {
  return (
    <div className={cn('min-w-0', className)}>
      <Label htmlFor={htmlFor} className="mb-2">{label}</Label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="mt-1.5 text-[13px] font-medium text-destructive dark:text-red-300">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-[13px] text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  )
}
