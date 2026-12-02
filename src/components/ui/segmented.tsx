import * as React from 'react'
import { cn } from '@/utils/cn'

export interface SegmentedOption<T extends string> {
  value: T
  label: React.ReactNode
}

export interface SegmentedControlProps<T extends string> {
  value: T
  onValueChange: (value: T) => void
  options: SegmentedOption<T>[]
  /** `lg` fills its container (login Phone | Email); `default` hugs its content (period chips). */
  size?: 'default' | 'lg'
  'aria-label'?: string
  className?: string
}

export function SegmentedControl<T extends string>({ value, onValueChange, options, size = 'default', className, ...aria }: SegmentedControlProps<T>) {
  return (
    <div role="radiogroup" aria-label={aria['aria-label']} className={cn('inline-flex rounded-lg bg-muted p-1', size === 'lg' && 'flex w-full rounded-xl', className)}>
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onValueChange(option.value)}
            className={cn(
              'whitespace-nowrap rounded-md font-medium text-muted-foreground transition-colors duration-150',
              size === 'lg' ? 'h-10 flex-1 rounded-lg text-[15px]' : 'h-8 px-3 text-[15px]',
              active && 'bg-background font-semibold text-foreground shadow-sm',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
