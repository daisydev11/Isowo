import { Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { MoneyText } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { paths } from '@/navigation/paths'
import { newId } from '@/utils/id'
import type { CatalogueOption } from './catalogue'

export interface DraftLine {
  key: string
  /** A CatalogueOption value, or '' until an item is chosen. */
  item: string
  /** Kept so a line still shows if its item has since left the catalogue. */
  name: string
  quantity: string
  price: string
}

export const blankLine = (): DraftLine => ({ key: newId(), item: '', name: '', quantity: '1', price: '' })

export interface RecordLinesEditorProps {
  lines: DraftLine[]
  onChange: (lines: DraftLine[]) => void
  options: CatalogueOption[]
  /** Which catalogue figure fills the price box. Leave out to hide prices (stock transfers). */
  priceFrom?: 'cost' | 'price'
  priceLabel?: string
  /** Shows "N in stock" and is used by the form to cap quantities. */
  showStock?: boolean
  error?: string | null
}

export function RecordLinesEditor({ lines, onChange, options, priceFrom, priceLabel = 'Unit price', showStock, error }: RecordLinesEditorProps) {
  const patch = (key: string, change: Partial<DraftLine>) => onChange(lines.map((l) => (l.key === key ? { ...l, ...change } : l)))
  const choose = (key: string, value: string) => {
    const option = options.find((o) => o.value === value)
    patch(key, { item: value, name: option?.name ?? '', price: option && priceFrom ? String(option[priceFrom]) : '' })
  }
  const total = lines.reduce((sum, l) => sum + (Number(l.quantity) || 0) * (Number(l.price) || 0), 0)

  if (options.length === 0 && lines.every((l) => !l.item)) {
    return <p className="rounded-xl border border-dashed border-card-border px-4 py-5 text-center text-sm text-muted-foreground">There is nothing in your catalogue to choose from yet. <Link to={paths.inventory} className="font-medium text-primary hover:underline">Add an item in Inventory</Link> first.</p>
  }
  return (
    <div className="space-y-3">
      {lines.map((line, index) => {
        const option = options.find((o) => o.value === line.item)
        return (
          <div key={line.key} className="rounded-xl border border-card-border bg-card p-3">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <Select value={line.item} onValueChange={(v) => choose(line.key, v)}>
                  <SelectTrigger fieldSize="sm" className="h-10" aria-label={`Item ${index + 1}`}><SelectValue placeholder={line.name || 'Choose an item'} /></SelectTrigger>
                  <SelectContent>{options.map((o) => <SelectItem key={o.value} value={o.value}>{o.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove item ${index + 1}`} disabled={lines.length === 1} onClick={() => onChange(lines.filter((l) => l.key !== line.key))}><Trash2 /></Button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label className="text-[13px] text-muted-foreground">Quantity
                <Input type="number" min={1} inputMode="numeric" placeholder="e.g. 10" className="mt-1 h-10" value={line.quantity} onChange={(e) => patch(line.key, { quantity: e.target.value })} />
              </label>
              {priceFrom ? (
                <label className="text-[13px] text-muted-foreground">{priceLabel} (₦)
                  <Input type="number" min={0} inputMode="decimal" placeholder="e.g. 2500" className="mt-1 h-10" value={line.price} onChange={(e) => patch(line.key, { price: e.target.value })} />
                </label>
              ) : (
                <p className="self-end pb-2.5 text-[13px] text-muted-foreground">{option && showStock ? `${option.stock} in stock here` : ''}</p>
              )}
            </div>
            {priceFrom && showStock && option && Number.isFinite(option.stock) && <p className="mt-1.5 text-[13px] text-muted-foreground">{option.stock} in stock now</p>}
          </div>
        )
      })}
      {error && <p role="alert" className="text-[13px] font-medium text-destructive dark:text-red-300">{error}</p>}
      <div className="flex items-center justify-between gap-3">
        <Button type="button" variant="outline" size="sm" onClick={() => onChange([...lines, blankLine()])}><Plus /> Add another item</Button>
        {priceFrom && <p className="text-[15px]">Total <MoneyText value={total} className="ml-1 font-bold" /></p>}
      </div>
    </div>
  )
}
