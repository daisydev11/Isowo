import { Download, FileSpreadsheet, FileText, Upload } from 'lucide-react'
import { useRef } from 'react'
import { parseCsv } from '@/components/expenses/expenseCsv'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useAppMutation } from '@/hooks/useAppMutation'
import { createTaxRate, recordActivity } from '@/services'
import type { TaxRate } from '@/types'
import { downloadTextFile, toCsv } from '@/utils/csv'
import { plural } from '@/utils/format'
import { notify } from '@/utils/toast'

const HEADERS = ['Name', 'Percentage', 'Applies', 'Active']

const ratesCsv = (rates: TaxRate[]) => toCsv(HEADERS, rates.map((t) => [t.name, t.rate, t.inclusive ? 'Already in prices' : 'Added at checkout', t.active && !t.archived ? 'Yes' : 'No']))

async function importRates(input: { text: string; existing: TaxRate[] }): Promise<{ added: number; skipped: number }> {
  const [header, ...lines] = parseCsv(input.text)
  const col = (name: string) => (header ?? []).findIndex((h) => h.trim().toLowerCase() === name)
  const at = { name: col('name'), rate: col('percentage'), applies: col('applies'), active: col('active') }
  const names = new Set(input.existing.map((t) => t.name.toLowerCase()))
  let added = 0
  let skipped = 0
  for (const line of lines) {
    const name = (line[at.name] ?? '').trim()
    const rate = Number((line[at.rate] ?? '').replace('%', ''))
    if (at.name < 0 || at.rate < 0 || name.length < 2 || !Number.isFinite(rate) || rate <= 0 || rate > 100 || names.has(name.toLowerCase())) { skipped++; continue }
    await createTaxRate({ name, rate, inclusive: /price/i.test(line[at.applies] ?? ''), active: !/^(no|false|0|off)$/i.test((line[at.active] ?? '').trim()) })
    names.add(name.toLowerCase())
    added++
  }
  if (added > 0) await recordActivity({ action: 'IMPORT', resourceType: 'Tax Rate', summary: `Imported ${plural(added, 'tax rate')} from CSV` })
  return { added, skipped }
}

/** Bulk Operations for tax rates: export the list, or add several rates from a CSV file. */
export function TaxBulkMenu({ rates }: { rates: TaxRate[] }) {
  const input = useRef<HTMLInputElement>(null)
  const exportRates = useAppMutation(
    async () => {
      downloadTextFile('tax-rates.csv', ratesCsv(rates))
      await recordActivity({ action: 'EXPORT', resourceType: 'Tax Rate', summary: `Exported ${plural(rates.length, 'tax rate')} to CSV` })
    },
    { success: () => ({ title: 'Tax rates exported', detail: `${plural(rates.length, 'rate')} saved as a CSV file.` }), errorTitle: 'Export failed' },
  )
  const importMutation = useAppMutation(importRates, {
    success: (result) => (result.added > 0 ? { title: 'Tax rates imported', detail: `${plural(result.added, 'rate')} added${result.skipped ? `, ${plural(result.skipped, 'line')} skipped` : ''}.` } : null),
    errorTitle: 'Import failed',
    onSuccess: (result) => {
      if (result.added === 0) notify.error('Nothing was imported', 'Each line needs a new Name and a Percentage between 0 and 100.')
    },
  })
  const onFile = async (file: File | undefined) => {
    if (file) importMutation.mutate({ text: await file.text(), existing: rates })
  }

  return (
    <>
      <input ref={input} type="file" accept=".csv,text/csv" className="sr-only" aria-label="Import tax rates from a CSV file" onChange={(event) => { void onFile(event.target.files?.[0]); event.target.value = '' }} />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" loading={importMutation.isPending}><FileText /> Bulk Operations</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-60">
          <DropdownMenuLabel>Export</DropdownMenuLabel>
          <DropdownMenuItem disabled={rates.length === 0} onSelect={() => exportRates.mutate()}><Download /> Export tax rates (CSV)</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Import</DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => input.current?.click()}><Upload /> Import from CSV</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => downloadTextFile('tax-rates-template.csv', toCsv(HEADERS, [['VAT', 7.5, 'Added at checkout', 'Yes']]))}><FileSpreadsheet /> Download the template</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
