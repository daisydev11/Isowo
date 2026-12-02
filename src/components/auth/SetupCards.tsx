import type { BusinessSetup } from '@/types'
import { cn } from '@/utils/cn'

const OPTIONS: { value: BusinessSetup; title: string; description: string }[] = [
  { value: 'solo', title: 'Solo owner', description: 'Only me, in one place' },
  { value: 'staff', title: 'With staff', description: 'A team working from one place' },
  { value: 'multi', title: 'Multi-store', description: 'Two or more branches' },
]

export interface SetupCardsProps {
  value: BusinessSetup | null
  onChange: (value: BusinessSetup) => void
  invalid?: boolean
  /** id for the first card, so a failed submit can focus it. */
  firstId: string
}

/** "How is your business set up?": three selectable cards. */
export function SetupCards({ value, onChange, invalid, firstId }: SetupCardsProps) {
  return (
    <div role="radiogroup" aria-label="How is your business set up?" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      {OPTIONS.map((option, index) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            id={index === 0 ? firstId : undefined}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              'flex min-h-[74px] flex-col justify-center rounded-lg border px-3.5 py-3 text-left transition-colors duration-150',
              selected ? 'border-primary bg-primary-soft ring-1 ring-primary' : 'border-border hover:border-input/60',
              invalid && !selected && 'border-destructive/60',
            )}
          >
            <span className="text-[15px] font-medium leading-5">{option.title}</span>
            <span className="mt-0.5 text-[13px] leading-[18px] text-muted-foreground">{option.description}</span>
          </button>
        )
      })}
    </div>
  )
}
