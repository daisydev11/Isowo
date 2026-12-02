import { FileClock, FilePlus2, Play, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDialog, EmptyState, FormField, MoneyText, SlideOver } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatDate, formatTime, plural } from '@/utils/format'
import type { SaleDraft } from './cart'

export interface DraftsPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  drafts: SaleDraft[]
  /** False while the cart is empty. */
  canSave: boolean
  onSave: (name: string) => void
  onResume: (draft: SaleDraft) => void
  onDelete: (draft: SaleDraft) => void
}

/** Carts parked for later: save the current one, pick one back up, or delete it. */
export function DraftsPanel({ open, onOpenChange, drafts, canSave, onSave, onResume, onDelete }: DraftsPanelProps) {
  const [name, setName] = useState('')
  const [doomed, setDoomed] = useState<SaleDraft | null>(null)
  const save = () => { onSave(name.trim()); setName('') }

  return (
    <>
      <SlideOver open={open} onOpenChange={onOpenChange} title="Drafts" description="Park a cart while the customer decides, then pick it back up.">
        <div className="space-y-3 rounded-xl border border-card-border bg-card p-4">
          <FormField label="Save the current cart" htmlFor="draft-name" hint={canSave ? 'A name helps you find it later. It is optional.' : 'Add an item to the cart first.'}>
            <Input id="draft-name" value={name} disabled={!canSave} placeholder="e.g. Mrs Ade, collecting at 4pm" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && canSave) save() }} />
          </FormField>
          <Button className="w-full" disabled={!canSave} onClick={save}><FilePlus2 /> Save as draft</Button>
        </div>

        {drafts.length === 0 ? (
          <EmptyState icon={FileClock} size="compact" title="No drafts saved" description="Carts you save for later are kept on this device and listed here." />
        ) : (
          <ul className="space-y-3">
            {drafts.map((draft) => {
              const units = draft.lines.reduce((sum, l) => sum + l.quantity, 0)
              return (
                <li key={draft.id} className="rounded-xl border border-card-border bg-background p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-semibold">{draft.name}</p>
                      <p className="text-[13px] text-muted-foreground">{plural(units, 'item')} · saved {formatDate(draft.savedAt)}, {formatTime(draft.savedAt)}</p>
                    </div>
                    <MoneyText value={draft.total} className="shrink-0 font-semibold" />
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" className="flex-1" onClick={() => onResume(draft)}><Play /> Resume</Button>
                    <Button size="sm" variant="outline" aria-label={`Delete draft ${draft.name}`} onClick={() => setDoomed(draft)}><Trash2 /> Delete</Button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </SlideOver>
      <ConfirmDialog
        open={doomed !== null}
        onOpenChange={(v) => { if (!v) setDoomed(null) }}
        title="Delete this draft?"
        description={<>The saved cart <strong>{doomed?.name}</strong> will be removed. Stock is not affected.</>}
        confirmLabel="Delete draft"
        destructive
        onConfirm={() => { if (doomed) onDelete(doomed); setDoomed(null) }}
      />
    </>
  )
}
