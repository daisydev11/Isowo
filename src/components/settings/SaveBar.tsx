import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'

export interface SaveBarProps {
  dirty: boolean
  saving?: boolean
  onSave: () => void
  onReset: () => void
  label?: string
  /** Shown instead of "unsaved changes" when the form has a problem. */
  problem?: string | null
}

/** One Save row for a page whose cards are saved together. Sticks to the bottom while there are changes. */
export function SaveBar({ dirty, saving, onSave, onReset, label = 'Save changes', problem }: SaveBarProps) {
  return (
    <div className={cn('flex flex-col gap-3 rounded-2xl border border-card-border bg-card px-5 py-4 sm:flex-row sm:items-center sm:justify-between', dirty && 'sticky bottom-4 z-20 border-primary/40 shadow-lg')}>
      <p role={problem ? 'alert' : undefined} className={cn('text-sm', problem ? 'font-medium text-destructive dark:text-red-300' : 'text-muted-foreground')}>
        {problem ?? (dirty ? 'You have changes that are not saved yet.' : 'Everything on this page is saved.')}
      </p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        {dirty && <Button variant="outline" onClick={onReset} disabled={saving}>Discard</Button>}
        <Button onMouseDown={(event) => event.preventDefault()} onClick={onSave} loading={saving} disabled={!dirty}>{label}</Button>
      </div>
    </div>
  )
}
