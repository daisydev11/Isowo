import { Copy } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { ActivityLogEntry } from '@/types'
import { formatDateTime } from '@/utils/format'
import { notify } from '@/utils/toast'
import { ActionPill, StatusText } from './activityBits'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_minmax(0,1fr)] items-start gap-3 py-2.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words font-medium">{children}</dd>
    </div>
  )
}

async function copyId(id: string) {
  try {
    await navigator.clipboard.writeText(id)
    notify.success('ID copied', 'The resource ID is on your clipboard.')
  } catch {
    notify.error('Could not copy', 'Select the ID and copy it by hand.')
  }
}

/** Everything recorded about one Activity Log entry. */
export function ActivityDetailDialog({ entry, onOpenChange }: { entry: ActivityLogEntry | null; onOpenChange: (open: boolean) => void }) {
  const extra = Object.entries(entry?.details ?? {})
  return (
    <Dialog open={Boolean(entry)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        {entry && (
          <>
            <DialogHeader>
              <DialogTitle>Activity details</DialogTitle>
              <DialogDescription>{entry.summary ?? 'No description was recorded for this entry.'}</DialogDescription>
            </DialogHeader>
            <dl className="divide-y divide-border">
              <Row label="User">{entry.userName}<span className="block font-normal text-muted-foreground">{entry.userEmail}</span></Row>
              <Row label="Action"><ActionPill entry={entry} /></Row>
              <Row label="Status"><StatusText status={entry.status} /></Row>
              <Row label="Time"><span className="tabular">{formatDateTime(entry.createdAt)}</span></Row>
              <Row label="Resource">{entry.resourceType}</Row>
              {entry.resourceId && (
                <Row label="Resource ID">
                  <span className="flex items-start gap-2">
                    <code className="min-w-0 flex-1 break-all rounded bg-muted px-1.5 py-0.5 text-[13px] font-normal">{entry.resourceId}</code>
                    <button type="button" aria-label="Copy resource ID" onClick={() => void copyId(entry.resourceId ?? '')} className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
                      <Copy className="size-4" />
                    </button>
                  </span>
                </Row>
              )}
              {extra.map(([key, value]) => <Row key={key} label={key}>{String(value ?? '—')}</Row>)}
            </dl>
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
