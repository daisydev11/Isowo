import { Plus, Trash2 } from 'lucide-react'
import { FormField } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatNumber } from '@/utils/format'
import { newVariantRow, toNumber, type ItemFormErrors, type ItemFormValues, type VariantRow } from './itemForm'

interface VariantsEditorProps {
  values: ItemFormValues
  errors: ItemFormErrors
  onChange: (patch: Partial<ItemFormValues>) => void
  onBlur: () => void
}

/** Option names once (Size, Colour), then one row per variant with its own stock and optional price. */
export function VariantsEditor({ values, errors, onChange, onBlur }: VariantsEditorProps) {
  const { optionNames, variants } = values
  const hasSecond = optionNames[1].trim() !== ''
  const setName = (index: 0 | 1, name: string) => onChange({ optionNames: index === 0 ? [name, optionNames[1]] : [optionNames[0], name] })
  const setRow = (key: string, patch: Partial<VariantRow>) => onChange({ variants: variants.map((row) => (row.key === key ? { ...row, ...patch } : row)) })
  const total = variants.reduce((sum, row) => sum + (toNumber(row.stock) || 0), 0)

  if (variants.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-input/60 p-4">
        <p className="text-[15px] font-semibold">Variants</p>
        <p className="mt-1 text-[13px] text-muted-foreground">Sold in different sizes or colours? Add each one with its own stock count.</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => onChange({ variants: [newVariantRow()], optionNames: optionNames[0] ? optionNames : ['Size', ''] })}>
          <Plus /> Add variants
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4 rounded-xl border border-card-border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[15px] font-semibold">Variants</p>
        <p className="tabular text-[13px] text-muted-foreground">{formatNumber(total)} in stock across {variants.length}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Option name" htmlFor="item-option-0" error={errors['option-0']}>
          <Input id="item-option-0" value={optionNames[0]} onChange={(e) => setName(0, e.target.value)} onBlur={onBlur} placeholder="Size" invalid={Boolean(errors['option-0'])} />
        </FormField>
        <FormField label="Second option (optional)" htmlFor="item-option-1">
          <Input id="item-option-1" value={optionNames[1]} onChange={(e) => setName(1, e.target.value)} placeholder="Colour" />
        </FormField>
      </div>
      <ul className="space-y-3">
        {variants.map((row, index) => {
          const id = `variant-${row.key}`
          const rowError = errors[`${id}-value`] ?? errors[`${id}-value2`] ?? errors[`${id}-stock`] ?? errors[`${id}-price`]
          return (
            <li key={row.key} className="rounded-lg bg-muted/50 p-3">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_84px_112px_36px]">
                <Input id={`item-${id}-value`} aria-label={`${optionNames[0] || 'Option'} for variant ${index + 1}`} value={row.values[0]} onChange={(e) => setRow(row.key, { values: [e.target.value, row.values[1]] })} onBlur={onBlur} placeholder={optionNames[0] || 'Value'} invalid={Boolean(errors[`${id}-value`])} className={hasSecond ? '' : 'col-span-2 sm:col-span-2'} />
                {hasSecond && (
                  <Input id={`item-${id}-value2`} aria-label={`${optionNames[1]} for variant ${index + 1}`} value={row.values[1]} onChange={(e) => setRow(row.key, { values: [row.values[0], e.target.value] })} onBlur={onBlur} placeholder={optionNames[1]} invalid={Boolean(errors[`${id}-value2`])} />
                )}
                <Input id={`item-${id}-stock`} aria-label={`Stock for variant ${index + 1}`} value={row.stock} onChange={(e) => setRow(row.key, { stock: e.target.value })} onBlur={onBlur} placeholder="Stock" inputMode="numeric" invalid={Boolean(errors[`${id}-stock`])} />
                <Input id={`item-${id}-price`} aria-label={`Price for variant ${index + 1}, optional`} value={row.price} onChange={(e) => setRow(row.key, { price: e.target.value })} onBlur={onBlur} placeholder="Price (opt.)" inputMode="decimal" invalid={Boolean(errors[`${id}-price`])} />
                <Button variant="ghost" size="icon" className="col-span-2 h-9 w-full text-muted-foreground sm:col-span-1 sm:h-11 sm:w-9" aria-label={`Remove variant ${index + 1}`} onClick={() => onChange({ variants: variants.filter((v) => v.key !== row.key) })}>
                  <Trash2 />
                </Button>
              </div>
              {rowError && <p role="alert" className="mt-1.5 text-[13px] font-medium text-destructive dark:text-red-300">{rowError}</p>}
            </li>
          )
        })}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="outline" size="sm" onClick={() => onChange({ variants: [...variants, newVariantRow()] })}><Plus /> Add another</Button>
        <p className="text-[13px] text-muted-foreground">Leave price blank to use the item's selling price.</p>
      </div>
    </div>
  )
}
