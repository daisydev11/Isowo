import { useRef } from 'react'
import { cn } from '@/utils/cn'

export const CODE_LENGTH = 6

export interface CodeInputProps {
  /** Up to six digits. */
  value: string
  onChange: (value: string) => void
  /** Called when the sixth digit goes in, by typing or pasting. */
  onComplete?: (value: string) => void
  invalid?: boolean
  disabled?: boolean
  /** id of the first box, so a label and a failed submit can focus it. */
  id: string
  describedBy?: string
}

/** Six boxes for an emailed code: moves on as you type, back on delete, and accepts a pasted code. */
export function CodeInput({ value, onChange, onComplete, invalid, disabled, id, describedBy }: CodeInputProps) {
  const boxes = useRef<(HTMLInputElement | null)[]>([])
  const digits = Array.from({ length: CODE_LENGTH }, (_, i) => value[i] ?? '')
  const focus = (index: number) => boxes.current[Math.max(0, Math.min(CODE_LENGTH - 1, index))]?.focus()

  const commit = (next: string, focusAt: number) => {
    const clean = next.replace(/\D/g, '').slice(0, CODE_LENGTH)
    onChange(clean)
    focus(focusAt)
    if (clean.length === CODE_LENGTH) onComplete?.(clean)
  }

  const onInput = (index: number, raw: string) => {
    const typed = raw.replace(/\D/g, '')
    if (!typed) return
    // More than one character means autofill or a paste into one box.
    if (typed.length > 1) { commit(value.slice(0, index) + typed, index + typed.length); return }
    commit(value.slice(0, index) + typed + value.slice(index + 1), index + 1)
  }

  const onKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace') {
      event.preventDefault()
      const at = digits[index] ? index : index - 1
      if (at < 0) return
      onChange(value.slice(0, at) + value.slice(at + 1))
      focus(at)
    } else if (event.key === 'ArrowLeft') { event.preventDefault(); focus(index - 1) }
    else if (event.key === 'ArrowRight') { event.preventDefault(); focus(index + 1) }
  }

  return (
    <div role="group" aria-label="6-digit code" className="flex justify-between gap-2" onPaste={(event) => { event.preventDefault(); commit(event.clipboardData.getData('text'), CODE_LENGTH - 1) }}>
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(node) => { boxes.current[index] = node }}
          id={index === 0 ? id : `${id}-${index + 1}`}
          value={digit}
          disabled={disabled}
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={CODE_LENGTH}
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${index + 1} of ${CODE_LENGTH}`}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={(event) => onInput(index, event.target.value)}
          onKeyDown={(event) => onKeyDown(index, event)}
          onFocus={(event) => event.target.select()}
          className={cn(
            'tabular h-14 w-full min-w-0 max-w-[52px] rounded-xl border bg-transparent text-center text-2xl font-semibold outline-none transition-colors',
            'focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/20 disabled:opacity-60',
            invalid ? 'border-destructive focus-visible:border-destructive focus-visible:ring-destructive/25' : digit ? 'border-primary/60' : 'border-input/45',
          )}
        />
      ))}
    </div>
  )
}
