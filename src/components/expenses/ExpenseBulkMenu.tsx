import { Download, FileSpreadsheet, FileText, Upload } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useAppMutation } from '@/hooks/useAppMutation'
import { createExpense, createExpenseCategory, listExpenseCategories, recordActivity } from '@/services'
import type { ExpenseWithCategory } from '@/types'
import { downloadTextFile } from '@/utils/csv'
import { dayKey } from '@/utils/date'
import { plural } from '@/utils/format'
import { notify } from '@/utils/toast'
import { expensesToCsv, expenseTemplateCsv, readExpenseCsv } from './expenseCsv'

async function importExpenses(text: string): Promise<{ added: number; skipped: string[] }> {
  const { rows, skipped } = readExpenseCsv(text)
  const categories = new Map((await listExpenseCategories()).map((c) => [c.name.toLowerCase(), c.id]))
  for (const row of rows) {
    let categoryId = categories.get(row.category.toLowerCase())
    if (!categoryId) {
      categoryId = (await createExpenseCategory(row.category)).id
      categories.set(row.category.toLowerCase(), categoryId)
    }
    await createExpense({ description: row.description, categoryId, amount: row.amount, paymentMethod: row.paymentMethod, date: row.date, note: row.note })
  }
  if (rows.length > 0) await recordActivity({ action: 'IMPORT', resourceType: 'Expense', summary: `Imported ${plural(rows.length, 'expense')} from CSV` })
  return { added: rows.length, skipped }
}

/** Bulk Operations for Expenses: export what is on screen, or bring rows in from a CSV file. */
export function ExpenseBulkMenu({ rows }: { rows: ExpenseWithCategory[] }) {
  const input = useRef<HTMLInputElement>(null)

  const exportRows = useAppMutation(
    async () => {
      downloadTextFile(`expenses-${dayKey(new Date())}.csv`, expensesToCsv(rows))
      await recordActivity({ action: 'EXPORT', resourceType: 'Expense', summary: `Exported ${plural(rows.length, 'expense')} to CSV` })
    },
    { success: () => ({ title: 'Expenses exported', detail: `${plural(rows.length, 'expense')} saved as a CSV file.` }), errorTitle: 'Export failed' },
  )
  const importRows = useAppMutation(importExpenses, {
    success: (result) =>
      result.added > 0
        ? { title: 'Expenses imported', detail: `${plural(result.added, 'expense')} added${result.skipped.length ? `, ${plural(result.skipped.length, 'line')} skipped` : ''}.` }
        : null,
    errorTitle: 'Import failed',
    onSuccess: (result) => {
      if (result.added === 0) notify.error('Nothing was imported', result.skipped[0] ?? 'The file has no expense rows.')
    },
  })

  const onFile = async (file: File | undefined) => {
    if (!file) return
    importRows.mutate(await file.text())
  }

  return (
    <>
      <input ref={input} type="file" accept=".csv,text/csv" className="sr-only" aria-label="Import expenses from a CSV file" onChange={(event) => { void onFile(event.target.files?.[0]); event.target.value = '' }} />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" loading={importRows.isPending}><FileText /> Bulk Operations</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-60">
          <DropdownMenuLabel>Export</DropdownMenuLabel>
          <DropdownMenuItem disabled={rows.length === 0} onSelect={() => exportRows.mutate()}><Download /> Export these expenses (CSV)</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Import</DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => input.current?.click()}><Upload /> Import from CSV</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => downloadTextFile('expenses-template.csv', expenseTemplateCsv())}><FileSpreadsheet /> Download the template</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
