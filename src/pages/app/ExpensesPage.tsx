import { Banknote, ListFilter, Plus, ReceiptText, Trash2, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ConfirmDialog, DataTable, EmptyState, ListToolbar, MoneyText, PageHeader, StatCard, StatGrid, TablePagination, type FilterChip } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { CategoriesDialog } from '@/components/expenses/CategoriesDialog'
import { ExpenseBulkMenu } from '@/components/expenses/ExpenseBulkMenu'
import { expenseColumns, expenseSearchText, expenseSortValue, EXPENSE_SORT_OPTIONS } from '@/components/expenses/expenseColumns'
import { DEFAULT_EXPENSE_FILTERS, NO_EXPENSE_FILTERS, dateFilterLabel, resolveDateFilter, type ExpenseFilters } from '@/components/expenses/expenseFilters'
import { DateRangeDialog, ExpenseFiltersMenu } from '@/components/expenses/ExpenseFiltersMenu'
import { ExpenseFormPanel } from '@/components/expenses/ExpenseFormPanel'
import { useExpenseCategories, useExpenses, useExpensesSummary } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useListState } from '@/hooks/useListState'
import { deleteExpense } from '@/services'
import { PAYMENT_METHOD_LABELS, type ExpenseWithCategory, type SortDirection } from '@/types'
import { formatMoney, plural } from '@/utils/format'

export default function ExpensesPage() {
  const [filters, setFilters] = useState<ExpenseFilters>(DEFAULT_EXPENSE_FILTERS)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ExpenseWithCategory | null>(null)
  const [deleting, setDeleting] = useState<ExpenseWithCategory[] | null>(null)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [rangeOpen, setRangeOpen] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const query = useMemo(() => ({ range: resolveDateFilter(filters.date), categoryId: filters.categoryId ?? undefined, paymentMethod: filters.paymentMethod ?? undefined }), [filters])
  const expenses = useExpenses(query)
  const summary = useExpensesSummary(query)
  const categories = useExpenseCategories()
  const list = useListState({ rows: expenses.data, searchText: expenseSearchText, sortValue: expenseSortValue })

  const remove = useAppMutation(async (rows: ExpenseWithCategory[]) => { for (const row of rows) await deleteExpense(row.id) }, {
    success: (_, rows) => ({ title: rows.length === 1 ? 'Expense deleted' : 'Expenses deleted', detail: rows.length === 1 ? `${rows[0].description} · ${formatMoney(rows[0].amount)}` : `${plural(rows.length, 'expense')} removed.` }),
    errorTitle: 'Expense not deleted',
    onSuccess: () => { setDeleting(null); setSelected(new Set()) },
  })

  const openForm = (expense: ExpenseWithCategory | null) => { setEditing(expense); setFormOpen(true) }
  const columns = useMemo(() => expenseColumns({ onEdit: openForm, onDelete: (row) => setDeleting([row]) }), [])

  const chips: FilterChip[] = []
  if (filters.date.preset !== 'all') chips.push({ id: 'date', label: dateFilterLabel(filters.date), onRemove: () => setFilters({ ...filters, date: { preset: 'all' } }) })
  const category = categories.data?.find((c) => c.id === filters.categoryId)
  if (filters.categoryId) chips.push({ id: 'category', label: category?.name ?? 'Category', onRemove: () => setFilters({ ...filters, categoryId: null }) })
  if (filters.paymentMethod) chips.push({ id: 'method', label: PAYMENT_METHOD_LABELS[filters.paymentMethod], onRemove: () => setFilters({ ...filters, paymentMethod: null }) })

  const selectedRows = (expenses.data ?? []).filter((row) => selected.has(row.id))
  const filtered = chips.length > 0 || list.search.trim() !== ''
  const addButton = <Button onClick={() => openForm(null)}><Plus /> Record an expense</Button>

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expenses"
        help="Rent, fuel, salaries and every other running cost. Expenses come off your profit on the dashboard."
        subtitle="Keep an eye on what it costs to run the business"
        actions={
          <>
            <ExpenseBulkMenu rows={list.filtered} />
            <Button variant="outline" onClick={() => setCategoriesOpen(true)}><ListFilter /> Categories</Button>
            <Button onClick={() => openForm(null)}><Plus /> Add Expense</Button>
          </>
        }
      />
      <StatGrid columns={2}>
        <StatCard label="Total Expenses" icon={Wallet} loading={summary.isLoading} value={<MoneyText value={summary.data?.total ?? 0} />} caption={dateFilterLabel(filters.date)} />
        <StatCard label="Transaction Count" icon={ReceiptText} loading={summary.isLoading} value={summary.data?.count ?? 0} />
      </StatGrid>
      <ListToolbar
        search={list.search}
        onSearchChange={list.setSearch}
        searchPlaceholder="Search expense, note or category"
        filterMenu={<ExpenseFiltersMenu filters={filters} onChange={(next) => { setFilters(next); list.setPage(1) }} categories={categories.data ?? []} onCustomRange={() => setRangeOpen(true)} />}
        filterCount={chips.length}
        sortOptions={EXPENSE_SORT_OPTIONS}
        sortValue={list.sort ? `${list.sort.key}:${list.sort.direction}` : 'date:desc'}
        sortLabel={list.sort ? undefined : 'Sort'}
        onSortChange={(value) => { const [key, direction] = value.split(':'); list.setSort({ key, direction: direction as SortDirection }) }}
        chips={chips}
        resultSummary={expenses.isLoading ? undefined : plural(list.total, 'expense')}
        onClearAll={() => setFilters(NO_EXPENSE_FILTERS)}
      />
      {selectedRows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary-soft px-4 py-2.5">
          <p className="text-sm font-semibold">{plural(selectedRows.length, 'expense')} selected · {formatMoney(selectedRows.reduce((sum, row) => sum + row.amount, 0))}</p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setSelected(new Set())}>Clear</Button>
            <Button variant="destructive" size="sm" onClick={() => setDeleting(selectedRows)}><Trash2 /> Delete</Button>
          </div>
        </div>
      )}
      <DataTable
        columns={columns}
        rows={list.pageRows}
        rowKey={(row) => row.id}
        sort={list.sort}
        onSortToggle={list.toggleSort}
        selection={{ selected, onChange: setSelected }}
        loading={expenses.isLoading}
        error={expenses.error}
        onRetry={() => void expenses.refetch()}
        minWidth={860}
        empty={
          <EmptyState
            icon={Banknote}
            title={filtered ? 'No expenses here' : 'No expenses yet'}
            description={filtered
              ? 'Nothing matches this view. Write down what you spend, such as rent, fuel and wages, so your profit reflects what is truly left. After older entries? Widen the dates in Filters.'
              : 'Write down what you spend, such as rent, fuel and wages, so your profit reflects what is truly left.'}
            action={addButton}
          />
        }
      />
      {list.total > 0 && <TablePagination page={list.page} pageCount={list.pageCount} pageSize={list.pageSize} total={list.total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} />}

      <ExpenseFormPanel open={formOpen} onOpenChange={setFormOpen} expense={editing} />
      <CategoriesDialog open={categoriesOpen} onOpenChange={setCategoriesOpen} />
      <DateRangeDialog open={rangeOpen} onOpenChange={setRangeOpen} value={filters.date} onApply={(date) => setFilters({ ...filters, date })} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(next) => !next && setDeleting(null)}
        title={deleting && deleting.length > 1 ? `Delete ${deleting.length} expenses?` : 'Delete this expense?'}
        description={deleting && deleting.length === 1 ? `${deleting[0].description} (${formatMoney(deleting[0].amount)}) will be removed and your profit figures will change. You cannot undo this.` : 'They will be removed and your profit figures will change. You cannot undo this.'}
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </div>
  )
}
