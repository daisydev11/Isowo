import { Download, FileSpreadsheet, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { SlideOver } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { useAppMutation } from '@/hooks/useAppMutation'
import { createProduct, recordActivity, type ProductInput } from '@/services'
import type { Product } from '@/types'
import { downloadTextFile } from '@/utils/csv'
import { plural } from '@/utils/format'
import { readImport, templateCsv, type ImportPreview } from './inventoryCsv'
import { exportProducts } from './useItemActions'

interface BulkOperationsPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Every item in the store, for the export. */
  products: Product[]
}

export function BulkOperationsPanel({ open, onOpenChange, products }: BulkOperationsPanelProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState('')
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  useEffect(() => { if (open) { setPreview(null); setFileName('') } }, [open])

  const live = products.filter((p) => p.status !== 'archived')
  const importItems = useAppMutation(
    async (items: ProductInput[]) => {
      for (const item of items) await createProduct(item)
      await recordActivity({ action: 'IMPORT', resourceType: 'Inventory', summary: `Imported ${plural(items.length, 'item')} from CSV`, details: { count: items.length } })
      return items.length
    },
    {
      success: (count) => ({ title: 'Import complete', detail: `${plural(count, 'item')} added to your inventory.` }),
      errorTitle: 'Import stopped',
      onSuccess: () => onOpenChange(false),
    },
  )

  const readFile = async (file: File | undefined) => {
    if (!file) return
    setFileName(file.name)
    try {
      setPreview(readImport(await file.text()))
    } catch {
      setPreview({ items: [], problems: ['We could not read that file. Save it as CSV and try again.'] })
    }
  }

  return (
    <SlideOver open={open} onOpenChange={onOpenChange} title="Bulk operations" description="Move many items in or out of Isowo in one go.">
      <section aria-labelledby="bulk-export" className="rounded-xl border border-card-border bg-card p-4">
        <h3 id="bulk-export" className="flex items-center gap-2 text-[15px] font-semibold"><Download className="size-[18px] text-primary" /> Export items</h3>
        <p className="mt-1 text-[13px] leading-5 text-muted-foreground">Download a CSV of {plural(live.length, 'item')} (drafts included, archived left out) with prices, stock and variants. Opens in Excel or Google Sheets.</p>
        <Button variant="outline" className="mt-3 w-full" disabled={live.length === 0} onClick={() => exportProducts(live)}><Download /> Export CSV</Button>
      </section>

      <section aria-labelledby="bulk-import" className="rounded-xl border border-card-border bg-card p-4">
        <h3 id="bulk-import" className="flex items-center gap-2 text-[15px] font-semibold"><Upload className="size-[18px] text-primary" /> Import items</h3>
        <p className="mt-1 text-[13px] leading-5 text-muted-foreground">Add items from a CSV file. It needs a Name and a Selling Price column; Type, SKU, Category, Description, Cost Price, Quantity and Reorder Level are optional.</p>
        <button type="button" className="mt-2 text-[13px] font-semibold text-primary hover:underline" onClick={() => downloadTextFile('isowo-import-template.csv', templateCsv())}>Download the template</button>
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" aria-label="CSV file to import" onChange={(e) => { void readFile(e.target.files?.[0]); e.target.value = '' }} />
        <Button variant="outline" className="mt-3 w-full" onClick={() => fileRef.current?.click()}><FileSpreadsheet /> {fileName ? 'Choose a different file' : 'Choose CSV file'}</Button>

        {preview && (
          <div className="mt-4 space-y-3" aria-live="polite">
            <p className="truncate text-[13px] text-muted-foreground">{fileName}</p>
            <p className="text-[15px] font-semibold">{plural(preview.items.length, 'item')} ready to import</p>
            {preview.items.length > 0 && (
              <ul className="scrollbar-thin max-h-40 divide-y divide-border overflow-y-auto rounded-lg border border-card-border text-[13px]">
                {preview.items.map((item, index) => (
                  <li key={`${item.name}-${index}`} className="flex items-center justify-between gap-3 px-3 py-2">
                    <span className="truncate">{item.name}</span>
                    <span className="shrink-0 text-muted-foreground">{item.type === 'service' ? 'Service' : `${item.quantity ?? 0} in stock`}</span>
                  </li>
                ))}
              </ul>
            )}
            {preview.problems.length > 0 && (
              <div role="alert" className="rounded-lg bg-warning/10 px-3 py-2.5 text-[13px] leading-5">
                <p className="font-semibold text-warning">{preview.items.length > 0 ? `${plural(preview.problems.length, 'row')} will be skipped` : 'This file cannot be imported'}</p>
                <ul className="mt-1 space-y-0.5 text-muted-foreground">{preview.problems.slice(0, 5).map((problem) => <li key={problem}>{problem}</li>)}</ul>
                {preview.problems.length > 5 && <p className="mt-1 text-muted-foreground">And {preview.problems.length - 5} more.</p>}
              </div>
            )}
            <Button className="w-full" disabled={preview.items.length === 0} loading={importItems.isPending} onClick={() => importItems.mutate(preview.items)}>Import {plural(preview.items.length, 'item')}</Button>
          </div>
        )}
      </section>
    </SlideOver>
  )
}
