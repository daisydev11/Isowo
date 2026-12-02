import { CircleAlert, CircleCheck, Download, FileSpreadsheet, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAppMutation } from '@/hooks/useAppMutation'
import { recordActivity } from '@/services'
import type { ResourceType } from '@/types'
import { downloadTextFile, toCsv } from '@/utils/csv'
import { plural } from '@/utils/format'
import { notify } from '@/utils/toast'
import { checkCsv, type ImportCheck } from './csvImport'

export interface BulkSpec<TRow, TInput> {
  /** Singular noun in lower case: "customer". */
  noun: string
  resourceType: ResourceType
  fileName: string
  /** Column headings shared by the export, the template and the import. */
  headers: string[]
  required: string[]
  toCells: (row: TRow) => (string | number | null | undefined)[]
  exampleRow: string[]
  /** Return the record to save, or a sentence saying what is wrong with the line. */
  toInput: (cells: Record<string, string>) => TInput | string
  save: (input: TInput) => Promise<unknown>
}

interface Props<TRow, TInput> {
  open: boolean
  onOpenChange: (open: boolean) => void
  rows: TRow[]
  spec: BulkSpec<TRow, TInput>
}

/** Export the list to CSV, or add many records at once from a CSV file. Used by Customers, Staff and Partners. */
export function BulkOperationsDialog<TRow, TInput>({ open, onOpenChange, rows, spec }: Props<TRow, TInput>) {
  const { noun } = spec
  const many = `${noun}s`
  const fileInput = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState('')
  const [check, setCheck] = useState<ImportCheck<TInput> | null>(null)

  useEffect(() => {
    if (open) { setFileName(''); setCheck(null) }
  }, [open])

  const importRows = useAppMutation(
    async (inputs: TInput[]) => {
      let saved = 0
      let failed = 0
      for (const input of inputs) {
        try { await spec.save(input); saved += 1 } catch { failed += 1 }
      }
      if (saved === 0) throw new Error(`None of the ${many} could be saved. Check for duplicates and try again.`)
      await recordActivity({ action: 'IMPORT', resourceType: spec.resourceType, summary: `Imported ${plural(saved, noun)} from CSV` })
      return { saved, failed }
    },
    {
      errorTitle: 'Import failed',
      success: ({ saved, failed }) => ({ title: 'Import complete', detail: `${plural(saved, noun)} added${failed ? `, ${failed} skipped` : ''}.` }),
      onSuccess: () => onOpenChange(false),
    },
  )

  const exportCsv = () => {
    downloadTextFile(`${spec.fileName}.csv`, toCsv(spec.headers, rows.map(spec.toCells)))
    void recordActivity({ action: 'EXPORT', resourceType: spec.resourceType, summary: `Exported ${plural(rows.length, noun)} to CSV` })
    notify.success('Export ready', `${plural(rows.length, noun)} saved to ${spec.fileName}.csv.`)
  }

  const readFile = async (file: File | undefined) => {
    if (!file) return
    setFileName(file.name)
    if (!/\.csv$/i.test(file.name) && file.type !== 'text/csv') {
      setCheck({ ready: [], problems: [{ line: 1, message: 'That is not a CSV file. Save your sheet as .csv and choose it again.' }] })
      return
    }
    setCheck(checkCsv(await file.text(), spec.headers, spec.required, spec.toInput))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Bulk operations</DialogTitle>
          <DialogDescription>Move many {many} in or out of Isowo in one go.</DialogDescription>
        </DialogHeader>

        <section className="rounded-xl border border-card-border bg-card p-4">
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"><Download className="size-[18px]" /></span>
            <div className="min-w-0 flex-1">
              <h3 className="text-[15px] font-semibold">Export to CSV</h3>
              <p className="mt-0.5 text-[13px] text-muted-foreground">Download {plural(rows.length, noun)} from the list you are viewing. Opens in Excel or Google Sheets.</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={exportCsv} disabled={rows.length === 0}><Download /> Download CSV</Button>
            </div>
          </div>
        </section>

        <section className="mt-3 rounded-xl border border-card-border bg-card p-4">
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"><Upload className="size-[18px]" /></span>
            <div className="min-w-0 flex-1">
              <h3 className="text-[15px] font-semibold">Import from CSV</h3>
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                Columns: {spec.headers.join(', ')}. Only {spec.required.join(' and ')} {spec.required.length > 1 ? 'are' : 'is'} required.{' '}
                <button type="button" className="font-semibold text-primary hover:underline" onClick={() => downloadTextFile(`${spec.fileName}-template.csv`, toCsv(spec.headers, [spec.exampleRow]))}>Download the template</button>
              </p>
              <input ref={fileInput} type="file" accept=".csv,text/csv" className="sr-only" aria-label={`Choose a CSV file of ${many}`} onChange={(event) => { void readFile(event.target.files?.[0]); event.target.value = '' }} />
              <Button variant="outline" size="sm" className="mt-3 max-w-full" onClick={() => fileInput.current?.click()}>
                <FileSpreadsheet /> <span className="truncate">{fileName || 'Choose CSV file'}</span>
              </Button>

              {check && (
                <div className="mt-3 space-y-2 text-[13px]" aria-live="polite">
                  {check.ready.length > 0 && (
                    <p className="flex items-center gap-1.5 font-medium text-success"><CircleCheck className="size-4" /> {plural(check.ready.length, noun)} ready to import</p>
                  )}
                  {check.problems.length > 0 && (
                    <div className="rounded-lg border border-destructive/25 bg-destructive/5 p-3">
                      <p className="flex items-center gap-1.5 font-semibold text-destructive dark:text-red-300"><CircleAlert className="size-4" /> {plural(check.problems.length, 'line')} will be skipped</p>
                      <ul className="mt-1.5 space-y-0.5 text-muted-foreground">
                        {check.problems.slice(0, 4).map((problem) => <li key={`${problem.line}-${problem.message}`}>Line {problem.line}: {problem.message}</li>)}
                        {check.problems.length > 4 && <li>and {check.problems.length - 4} more</li>}
                      </ul>
                    </div>
                  )}
                  {check.ready.length > 0 && (
                    <Button size="sm" loading={importRows.isPending} onClick={() => importRows.mutate(check.ready)}>
                      <Upload /> Import {plural(check.ready.length, noun)}
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </DialogContent>
    </Dialog>
  )
}
