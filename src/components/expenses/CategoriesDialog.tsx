import { Check, Pencil, Plus, Tags, Trash2, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { ConfirmDialog, EmptyState, ErrorState } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useExpenseCategories } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { createExpenseCategory, deleteExpenseCategory, updateExpenseCategory } from '@/services'
import type { ExpenseCategory } from '@/types'

export function CategoriesDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const categories = useExpenseCategories()
  const [name, setName] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)
  const [removing, setRemoving] = useState<ExpenseCategory | null>(null)

  const add = useAppMutation(createExpenseCategory, {
    success: (category) => ({ title: 'Category added', detail: `${category.name} is ready to use on expenses.` }),
    errorTitle: 'Category not added',
    onSuccess: () => setName(''),
  })
  const rename = useAppMutation((input: { id: string; name: string }) => updateExpenseCategory(input.id, input.name), {
    success: (category) => ({ title: 'Category renamed', detail: `It is now called ${category.name}.` }),
    errorTitle: 'Category not renamed',
    onSuccess: () => setEditing(null),
  })
  const remove = useAppMutation((category: ExpenseCategory) => deleteExpenseCategory(category.id), {
    success: (_, category) => ({ title: 'Category deleted', detail: `${category.name} has been removed.` }),
    errorTitle: 'Category not deleted',
    onSuccess: () => setRemoving(null),
  })

  const taken = (value: string, exceptId?: string) => (categories.data ?? []).some((c) => c.id !== exceptId && c.name.toLowerCase() === value.trim().toLowerCase())

  const submitAdd = (event: FormEvent) => {
    event.preventDefault()
    if (name.trim().length < 2) return setAddError('Give the category a name.')
    if (taken(name)) return setAddError('That category already exists.')
    setAddError(null)
    add.mutate(name)
  }
  const submitRename = (event: FormEvent) => {
    event.preventDefault()
    if (!editing || editing.name.trim().length < 2 || taken(editing.name, editing.id)) return
    rename.mutate(editing)
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Expense categories</DialogTitle>
            <DialogDescription>Group spending so you can see where the money goes.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submitAdd} noValidate className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <Input placeholder="New category, e.g. Packaging" aria-label="New category name" value={name} invalid={Boolean(addError)} onChange={(e) => { setName(e.target.value); setAddError(null) }} />
              {addError && <p role="alert" className="mt-1.5 text-[13px] font-medium text-destructive dark:text-red-300">{addError}</p>}
            </div>
            <Button type="submit" className="h-11" loading={add.isPending}><Plus /> Add</Button>
          </form>
          <div className="mt-4 overflow-hidden rounded-xl border border-card-border">
            {categories.isLoading ? (
              <div className="space-y-3 p-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-6 w-full" />)}</div>
            ) : categories.error ? (
              <ErrorState onRetry={() => void categories.refetch()} className="py-8" />
            ) : (categories.data ?? []).length === 0 ? (
              <EmptyState size="compact" icon={Tags} title="No categories yet" description="Add your first one above, such as Rent or Fuel." />
            ) : (
              <ul className="scrollbar-thin max-h-[46vh] divide-y divide-border overflow-y-auto">
                {(categories.data ?? []).map((category) => (
                  <li key={category.id} className="flex min-h-[52px] items-center gap-2 px-3 py-1.5">
                    {editing?.id === category.id ? (
                      <form onSubmit={submitRename} className="flex flex-1 items-center gap-1.5">
                        <Input autoFocus className="h-9" placeholder="Category name" aria-label={`Rename ${category.name}`} value={editing.name} invalid={taken(editing.name, editing.id)} onChange={(e) => setEditing({ id: category.id, name: e.target.value })} />
                        <Button type="submit" size="icon-sm" aria-label="Save name" loading={rename.isPending}>{!rename.isPending && <Check />}</Button>
                        <Button variant="ghost" size="icon-sm" aria-label="Cancel rename" onClick={() => setEditing(null)}><X /></Button>
                      </form>
                    ) : (
                      <>
                        <span className="min-w-0 flex-1 truncate pl-1 text-[15px] font-medium">{category.name}</span>
                        {category.builtIn && <Badge variant="neutral">Starter</Badge>}
                        <Button variant="ghost" size="icon-sm" aria-label={`Rename ${category.name}`} onClick={() => setEditing({ id: category.id, name: category.name })}><Pencil /></Button>
                        <Button variant="ghost" size="icon-sm" aria-label={`Delete ${category.name}`} className="text-destructive dark:text-red-300" onClick={() => setRemoving(category)}><Trash2 /></Button>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(next) => !next && setRemoving(null)}
        title={`Delete ${removing?.name ?? 'category'}?`}
        description="Expenses keep their records. A category that still has expenses cannot be deleted until you move them."
        confirmLabel="Delete category"
        destructive
        loading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing)}
      />
    </>
  )
}
