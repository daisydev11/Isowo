import { Archive, ArchiveRestore, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Switch } from '@/components/ui/switch'
import type { TaxRate } from '@/types'
import { cn } from '@/utils/cn'

export interface TaxRatesListProps {
  rates: TaxRate[]
  /** Id of the rate whose switch is saving. */
  busyId?: string | null
  onToggle: (rate: TaxRate, active: boolean) => void
  onEdit: (rate: TaxRate) => void
  onArchive: (rate: TaxRate) => void
  onRestore: (rate: TaxRate) => void
  onDelete: (rate: TaxRate) => void
}

/** "7.5" stays "7.5%", "10" stays "10%". */
export const percentText = (rate: number) => `${Number(rate.toFixed(2))}%`

export function TaxRatesList({ rates, busyId, onToggle, onEdit, onArchive, onRestore, onDelete }: TaxRatesListProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-card-border bg-background">
      <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,2fr)_88px_44px] gap-4 bg-muted/50 px-5 py-3 text-[13px] font-semibold md:grid">
        <span>Name</span><span>Percentage</span><span>Applies to</span><span>Active</span><span className="sr-only">Actions</span>
      </div>
      <ul className="divide-y divide-border">
        {rates.map((rate) => (
          <li key={rate.id} className={cn('grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,2fr)_88px_44px]', rate.archived && 'bg-muted/30')}>
            <div className="min-w-0">
              <p className="flex items-center gap-2 font-semibold">
                <span className="truncate">{rate.name}</span>
                {rate.archived && <Badge variant="neutral">Archived</Badge>}
              </p>
              <p className="text-[13px] text-muted-foreground md:hidden">{percentText(rate.rate)} · {rate.inclusive ? 'already in prices' : 'added at checkout'}</p>
            </div>
            <p className="tabular hidden text-[15px] font-semibold md:block">{percentText(rate.rate)}</p>
            <p className="hidden text-sm text-muted-foreground md:block">{rate.inclusive ? 'Every item, already inside the price' : 'Every item, added on top at checkout'}</p>
            <div>
              {rate.archived ? (
                <span className="text-[13px] text-muted-foreground">Off</span>
              ) : (
                <Switch aria-label={`Charge ${rate.name}`} checked={rate.active} disabled={busyId === rate.id} onCheckedChange={(active) => onToggle(rate, active)} />
              )}
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label={`Actions for ${rate.name}`} className="inline-flex size-8 items-center justify-center rounded-md hover:bg-muted">
                  <MoreHorizontal className="size-[18px]" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {!rate.archived && <DropdownMenuItem onSelect={() => onEdit(rate)}><Pencil /> Edit rate</DropdownMenuItem>}
                {rate.archived
                  ? <DropdownMenuItem onSelect={() => onRestore(rate)}><ArchiveRestore /> Restore rate</DropdownMenuItem>
                  : <DropdownMenuItem onSelect={() => onArchive(rate)}><Archive /> Archive rate</DropdownMenuItem>}
                <DropdownMenuItem destructive onSelect={() => onDelete(rate)}><Trash2 /> Delete rate</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        ))}
      </ul>
    </div>
  )
}
