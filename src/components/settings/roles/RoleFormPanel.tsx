import { useEffect, useState } from 'react'
import { FormField, SlideOver } from '@/components/shared'
import { Input, Textarea } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { CustomRole } from '@/types'
import { newId } from '@/utils/id'
import { useValidation, type Rules } from '../useDraft'
import type { RoleColumn } from './roleModel'

interface Values { name: string; description: string; copyFrom: string }

export interface RoleFormPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The custom role being edited; leave out to add one. */
  role?: CustomRole | null
  columns: RoleColumn[]
  saving?: boolean
  onSave: (role: CustomRole) => void
}

/** Add a role, or rename one you added. Permissions are ticked in the matrix afterwards. */
export function RoleFormPanel({ open, onOpenChange, role, columns, saving, onSave }: RoleFormPanelProps) {
  const [values, setValues] = useState<Values>({ name: '', description: '', copyFrom: 'cashier' })
  const rules: Rules<Values> = {
    name: (v) => {
      const name = v.name.trim().toLowerCase()
      if (name.length < 2) return 'Enter a name for this role'
      return columns.some((c) => c.id !== role?.id && c.name.toLowerCase() === name) ? 'You already have a role with this name' : null
    },
  }
  const form = useValidation(values, rules, 'role')
  useEffect(() => {
    if (!open) return
    setValues({ name: role?.name ?? '', description: role?.description ?? '', copyFrom: 'cashier' })
    form.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, role])

  const submit = () => {
    if (!form.check()) return
    const source = columns.find((c) => c.id === values.copyFrom)
    onSave({
      id: role?.id ?? newId(),
      name: values.name.trim(),
      description: values.description.trim() || undefined,
      allowed: role ? role.allowed : (source?.allowed ?? ['dashboard']),
    })
  }

  return (
    <SlideOver
      open={open}
      onOpenChange={onOpenChange}
      title={role ? 'Edit role' : 'Add a role'}
      description={role ? 'Rename this role or change what it is for.' : 'Name the role, pick a starting point, then fine-tune its pages in the table.'}
      onSubmit={submit}
      submitLabel={role ? 'Save role' : 'Add role'}
      submitting={saving}
      submitFaded={!values.name.trim()}
    >
      <FormField label="Role name" htmlFor={form.id('name')} error={form.error('name')}>
        <Input id={form.id('name')} value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} onBlur={form.blur('name')} invalid={Boolean(form.error('name'))} placeholder="e.g. Stock keeper" autoFocus />
      </FormField>
      <FormField label="What is this role for?" htmlFor="role-description" hint="Optional. Helps you remember later.">
        <Textarea id="role-description" value={values.description} onChange={(e) => setValues({ ...values, description: e.target.value })} placeholder="e.g. Receives deliveries and counts stock" rows={3} />
      </FormField>
      {!role && (
        <FormField label="Start with the pages of" htmlFor="role-copy" hint="You can tick and untick pages after the role is added.">
          <Select value={values.copyFrom} onValueChange={(copyFrom) => setValues({ ...values, copyFrom })}>
            <SelectTrigger id="role-copy"><SelectValue placeholder="Choose a role to copy" /></SelectTrigger>
            <SelectContent>{columns.filter((c) => c.kind !== 'owner').map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
          </Select>
        </FormField>
      )}
    </SlideOver>
  )
}
