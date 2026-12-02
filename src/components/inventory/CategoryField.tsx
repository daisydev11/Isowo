import { useState } from 'react'
import { FormField } from '@/components/shared'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const NEW = '__new__'
const NONE = '__none__'

/** Pick one of the categories already in use, or type a new one. */
export function CategoryField({ value, categories, onChange }: { value: string; categories: string[]; onChange: (value: string) => void }) {
  const [creating, setCreating] = useState(false)
  const typing = creating || categories.length === 0 || (value !== '' && !categories.includes(value))

  if (typing) {
    return (
      <FormField
        label="Category (optional)"
        htmlFor="item-category"
        hint={categories.length > 0 ? <button type="button" className="font-semibold text-primary hover:underline" onClick={() => { setCreating(false); onChange('') }}>Pick an existing category</button> : 'Groups similar items, e.g. Dresses.'}
      >
        <Input id="item-category" value={value} onChange={(e) => onChange(e.target.value)} placeholder="New category name" autoComplete="off" autoFocus={creating} />
      </FormField>
    )
  }
  return (
    <FormField label="Category (optional)" htmlFor="item-category" hint="Pick one, or create a new one from the list.">
      <Select
        value={value}
        onValueChange={(next) => {
          if (next === NEW) { setCreating(true); onChange('') }
          else onChange(next === NONE ? '' : next)
        }}
      >
        <SelectTrigger id="item-category"><SelectValue placeholder="Choose a category" /></SelectTrigger>
        <SelectContent>
          {categories.map((category) => <SelectItem key={category} value={category}>{category}</SelectItem>)}
          <SelectItem value={NONE}>No category</SelectItem>
          <SelectItem value={NEW} className="font-semibold text-primary">+ Create new category</SelectItem>
        </SelectContent>
      </Select>
    </FormField>
  )
}
