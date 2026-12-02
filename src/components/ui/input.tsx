import { Eye, EyeOff } from 'lucide-react'
import * as React from 'react'
import { cn } from '@/utils/cn'

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  /** `lg` is the 48px field used on sign-up and login; the default is the 44px app field. */
  fieldSize?: 'default' | 'lg'
  invalid?: boolean
  /** Icon shown inside the field on the left. */
  leading?: React.ReactNode
}

export const inputClass = (fieldSize: 'default' | 'lg' = 'default', invalid = false) =>
  cn(
    'w-full rounded-lg border bg-background px-3.5 text-[15px] text-foreground transition-colors duration-150',
    'focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25',
    'disabled:cursor-not-allowed disabled:opacity-60',
    fieldSize === 'lg' ? 'h-12 border-input/45 bg-transparent' : 'h-11 border-input/70',
    invalid && 'border-destructive focus-visible:border-destructive focus-visible:ring-destructive/25',
  )

export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, fieldSize = 'default', invalid, leading, ...props }, ref) => {
  const field = <input ref={ref} aria-invalid={invalid || undefined} className={cn(inputClass(fieldSize, invalid), leading ? 'pl-10' : '', className)} {...props} />
  if (!leading) return field
  return (
    <div className="relative w-full">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground [&_svg]:size-[18px]">{leading}</span>
      {field}
    </div>
  )
})
Input.displayName = 'Input'

/** Password field with an eye button that switches between hidden and visible. */
export const PasswordInput = React.forwardRef<HTMLInputElement, Omit<InputProps, 'type' | 'leading'>>(({ className, ...props }, ref) => {
  const [visible, setVisible] = React.useState(false)
  return (
    <div className="relative w-full">
      <Input ref={ref} type={visible ? 'text' : 'password'} className={cn('pr-11', className)} {...props} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
      >
        {visible ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
      </button>
    </div>
  )
})
PasswordInput.displayName = 'PasswordInput'

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(
  ({ className, invalid, ...props }, ref) => (
    <textarea ref={ref} aria-invalid={invalid || undefined} className={cn(inputClass('default', invalid), 'h-auto min-h-[88px] py-2.5', className)} {...props} />
  ),
)
Textarea.displayName = 'Textarea'
