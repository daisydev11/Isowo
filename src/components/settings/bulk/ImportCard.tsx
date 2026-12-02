import { CircleAlert, CircleCheck, FileUp, Upload, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { EmptyState } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAppMutation } from '@/hooks/useAppMutation'
import { recordActivity } from '@/services'
import { plural } from '@/utils/format'
import { SettingsSection } from '../SettingsShell'
import { readSheet } from './csvParse'
import type { BulkEntity, RowResult } from './entities'

const MAX_ROWS = 200
const PREVIEW_ROWS = 50

interface Parsed {
  fileName: string
  rows: { line: number; cells: Record<string, string>; result: RowResult<unknown> }[]
  ignored: string[]
}

/** Choose a CSV file, check every row, then add the rows that pass. */
export function ImportCard({ entity }: { entity: BulkEntity }) {
  const input = useRef<HTMLInputElement>(null)
  const [parsed, setParsed] = useState<Parsed | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const [one, many] = entity.noun
  const headers = entity.columns.map((c) => c.header)

  const onFile = async (file: File | undefined) => {
    setParsed(null)
    setProblem(null)
    if (!file) return
    if (!/\.csv$/i.test(file.name) && file.type !== 'text/csv') return setProblem('Choose a CSV file. In Excel or Google Sheets, use “Save as” or “Download” and pick CSV.')
    try {
      const sheet = readSheet(await file.text(), headers)
      const required = entity.columns.filter((c) => c.required && sheet.missing.includes(c.header)).map((c) => c.header)
      if (required.length) return setProblem(`The file is missing ${required.length === 1 ? 'this heading' : 'these headings'}: ${required.join(', ')}. Download the template to see what we expect.`)
      if (sheet.records.length === 0) return setProblem('The file has headings but no rows under them.')
      if (sheet.records.length > MAX_ROWS) return setProblem(`The file has ${sheet.records.length} rows. Import up to ${MAX_ROWS} at a time.`)
      const check = await entity.prepare()
      setParsed({ fileName: file.name, ignored: sheet.ignored, rows: sheet.records.map((cells, i) => ({ line: i + 2, cells, result: check(cells) })) })
    } catch {
      setProblem('We could not read that file. Check it is a CSV and try again.')
    }
  }

  const ready = parsed?.rows.filter((r) => r.result.input !== null) ?? []
  const failed = (parsed?.rows.length ?? 0) - ready.length

  const run = useAppMutation(async () => {
    let added = 0
    let refused = 0
    setProgress(0)
    for (const row of ready) {
      try {
        await entity.create(row.result.input)
        added++
      } catch {
        refused++
      }
      setProgress(added + refused)
    }
    await recordActivity({ action: 'IMPORT', resourceType: entity.resource, summary: `Imported ${plural(added, one, many)} from ${parsed?.fileName ?? 'a CSV file'}` })
    return { added, skipped: refused + failed }
  }, {
    success: ({ added, skipped }) => ({ title: `${entity.label} imported`, detail: `${plural(added, one, many)} added${skipped ? `, ${plural(skipped, 'row')} skipped` : ''}.` }),
    errorTitle: 'Import did not finish',
    onSuccess: () => setParsed(null),
  })

  return (
    <SettingsSection title={`Import ${many}`} description={`Add many ${many} at once from a CSV file. Nothing is saved until you press Import.`} flush={Boolean(parsed)}>
      <input ref={input} type="file" accept=".csv,text/csv" className="sr-only" aria-label={`Choose a CSV file of ${many}`} onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = '' }} />
      {!parsed ? (
        <>
          <EmptyState
            size="compact"
            icon={FileUp}
            title="Choose a CSV file"
            description={<>Headings we look for: {entity.columns.map((c) => `${c.header}${c.required ? '*' : ''}`).join(', ')}. Those marked * must be filled in. Up to {MAX_ROWS} rows a file.</>}
            action={<Button onClick={() => input.current?.click()}><Upload /> Choose file</Button>}
            className="rounded-xl border border-dashed border-input/60"
          />
          {problem && <p role="alert" className="flex items-start gap-2 text-[13px] font-medium text-destructive dark:text-red-300"><CircleAlert className="mt-0.5 size-4 shrink-0" /> {problem}</p>}
        </>
      ) : (
        <>
          <div className="flex flex-col gap-3 px-5 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{parsed.fileName}</p>
              <p className="flex flex-wrap items-center gap-2 pt-1 text-[13px]">
                <Badge variant="success"><CircleCheck /> {ready.length} ready</Badge>
                {failed > 0 && <Badge variant="danger-soft"><CircleAlert /> {failed} with problems</Badge>}
                {parsed.ignored.length > 0 && <span className="text-muted-foreground">Columns not used: {parsed.ignored.join(', ')}</span>}
              </p>
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button variant="outline" disabled={run.isPending} onClick={() => setParsed(null)}><X /> Clear</Button>
              <Button loading={run.isPending} disabled={ready.length === 0} onClick={() => run.mutate()}>{run.isPending ? `Importing ${progress} of ${ready.length}` : `Import ${plural(ready.length, one, many)}`}</Button>
            </div>
          </div>
          {failed > 0 && <p className="px-5 pb-4 text-[13px] text-muted-foreground">Rows with problems are skipped. Fix them in your file and choose it again to bring them in.</p>}
          <div className="scrollbar-thin max-h-[420px] overflow-auto border-t border-border">
            <table className="w-full border-collapse text-left text-[13px]" style={{ minWidth: 220 + headers.length * 130 }}>
              <thead className="sticky top-0 z-10 bg-muted">
                <tr>
                  <th scope="col" className="px-5 py-2.5 font-semibold">Row</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">Check</th>
                  {headers.map((h) => <th key={h} scope="col" className="whitespace-nowrap px-3 py-2.5 font-semibold">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {parsed.rows.slice(0, PREVIEW_ROWS).map((row) => (
                  <tr key={row.line} className="border-t border-border align-top">
                    <td className="px-5 py-2.5 tabular text-muted-foreground">{row.line}</td>
                    <td className="min-w-[180px] px-3 py-2.5">
                      {row.result.input !== null
                        ? <span className="inline-flex items-center gap-1.5 font-medium text-success"><CircleCheck className="size-4" /> Ready</span>
                        : <ul className="space-y-0.5 font-medium text-destructive dark:text-red-300">{row.result.errors.map((error) => <li key={error}>{error}</li>)}</ul>}
                    </td>
                    {headers.map((h) => <td key={h} className="max-w-[220px] truncate px-3 py-2.5">{row.cells[h] || <span className="text-muted-foreground">–</span>}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {parsed.rows.length > PREVIEW_ROWS && <p className="border-t border-border px-5 py-3 text-[13px] text-muted-foreground">Showing the first {PREVIEW_ROWS} of {parsed.rows.length} rows. Every row is checked and imported.</p>}
        </>
      )}
    </SettingsSection>
  )
}
