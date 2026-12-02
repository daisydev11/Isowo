import { ImagePlus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { FormField, SlideOver } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { SegmentedControl } from '@/components/ui/segmented'
import { useAppMutation } from '@/hooks/useAppMutation'
import { createProduct, updateProduct, type ProductInput } from '@/services'
import type { Product, ProductStatus } from '@/types'
import { formatMoney, formatPercent } from '@/utils/format'
import { CategoryField } from './CategoryField'
import { ItemThumb } from './ItemCells'
import { emptyItem, itemFromProduct, itemToInput, readImageFile, toNumber, validateItem, type ItemFormErrors, type ItemFormValues } from './itemForm'
import { VariantsEditor } from './VariantsEditor'

interface ItemFormPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The item being edited, or null to add a new one. */
  product: Product | null
  categories: string[]
}

export function ItemFormPanel({ open, onOpenChange, product, categories }: ItemFormPanelProps) {
  const [values, setValues] = useState<ItemFormValues>(emptyItem)
  const [errors, setErrors] = useState<ItemFormErrors>({})
  const [touched, setTouched] = useState(false)
  const [imageError, setImageError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setValues(product ? itemFromProduct(product) : emptyItem())
    setErrors({})
    setTouched(false)
    setImageError(null)
  }, [open, product])

  const save = useAppMutation((input: ProductInput) => (product ? updateProduct(product.id, input) : createProduct(input)), {
    success: (saved) =>
      saved.status === 'draft'
        ? { title: 'Draft saved', detail: `${saved.name} is in Drafts until you publish it.` }
        : { title: product ? 'Item updated' : 'Item added', detail: `${saved.name} is ${product ? 'up to date' : 'now in your inventory'}.` },
    errorTitle: 'Item not saved',
    onSuccess: () => onOpenChange(false),
  })

  const patch = (next: Partial<ItemFormValues>) => {
    const merged = { ...values, ...next }
    setValues(merged)
    if (touched) setErrors(validateItem(merged, false))
  }
  /** Validate on blur: only flags the fields the person has already been through a submit or blur for. */
  const blur = (key: string) => {
    const message = validateItem(values, false)[key]
    setErrors((current) => {
      const next = { ...current }
      if (message) next[key] = message
      else delete next[key]
      return next
    })
  }

  const submit = (status: ProductStatus) => {
    const found = validateItem(values, status === 'draft')
    setErrors(found)
    setTouched(status !== 'draft')
    const first = Object.keys(found)[0]
    if (first) return window.setTimeout(() => document.getElementById(`item-${first}`)?.focus(), 0)
    save.mutate(itemToInput(values, status))
  }

  const pickImage = async (file: File | undefined) => {
    if (!file) return
    try {
      patch({ imageUrl: await readImageFile(file) })
      setImageError(null)
    } catch (error) {
      setImageError(error instanceof Error ? error.message : 'We could not read that picture.')
    }
  }

  const isService = values.type === 'service'
  const canDraft = !product || product.status === 'draft'
  const liveStatus: ProductStatus = product && product.status !== 'draft' ? product.status : 'active'
  const cost = toNumber(values.costPrice) ?? 0
  const price = toNumber(values.sellingPrice)
  const marginHint = price && price > 0 && !Number.isNaN(cost) ? `Margin ${formatMoney(price - cost)} (${formatPercent(((price - cost) / price) * 100)}) per ${isService ? 'job' : 'unit'}` : 'What the customer pays.'
  const field = (key: 'name' | 'sku' | 'quantity' | 'costPrice' | 'sellingPrice' | 'reorderLevel') => ({
    id: `item-${key}`, value: values[key], invalid: Boolean(errors[key]),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => patch({ [key]: e.target.value }), onBlur: () => blur(key),
  })

  return (
    <SlideOver
      open={open}
      onOpenChange={onOpenChange}
      wide
      title={product ? 'Edit item' : 'Add item'}
      description={product ? 'Change the details, prices or variants of this item.' : 'Add a product you stock or a service you offer.'}
      onSubmit={() => submit(liveStatus)}
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          {canDraft && <Button variant="secondary" disabled={save.isPending} onClick={() => submit('draft')}>Save as draft</Button>}
          <Button type="submit" loading={save.isPending} faded={!values.name.trim()}>{!product ? 'Add item' : product.status === 'draft' ? 'Publish item' : 'Save changes'}</Button>
        </>
      }
    >
      <SegmentedControl aria-label="Item type" size="lg" value={values.type} onValueChange={(type) => patch({ type })} options={[{ value: 'product', label: 'Product' }, { value: 'service', label: 'Service' }]} />
      <FormField label="Item name" htmlFor="item-name" error={errors.name}>
        <Input {...field('name')} placeholder={isService ? 'e.g. Hemming and alteration' : 'e.g. Ankara wrap dress'} autoComplete="off" />
      </FormField>

      <FormField label="Image (optional)" htmlFor="item-image" error={imageError} hint="PNG or JPG. We shrink it to a small thumbnail.">
        <div className="flex items-center gap-3">
          <ItemThumb product={{ imageUrl: values.imageUrl || undefined, type: values.type, name: values.name }} size="lg" />
          <input ref={fileRef} id="item-image" type="file" accept="image/*" className="sr-only" onChange={(e) => { void pickImage(e.target.files?.[0]); e.target.value = '' }} />
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}><ImagePlus /> {values.imageUrl ? 'Replace image' : 'Upload image'}</Button>
          {values.imageUrl && <Button variant="ghost" size="sm" onClick={() => patch({ imageUrl: '' })}>Remove</Button>}
        </div>
      </FormField>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="SKU (optional)" htmlFor="item-sku" hint="Your own code for this item.">
          <Input {...field('sku')} placeholder="e.g. DR-001" autoComplete="off" />
        </FormField>
        <CategoryField value={values.category} categories={categories} onChange={(category) => patch({ category })} />
      </div>
      <FormField label="Description (optional)" htmlFor="item-description">
        <Textarea id="item-description" value={values.description} onChange={(e) => patch({ description: e.target.value })} placeholder="Anything that helps your team pick the right item" />
      </FormField>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="Cost price" htmlFor="item-costPrice" error={errors.costPrice} hint={isService ? 'What it costs you to deliver. Leave blank if nothing.' : 'What you pay your supplier per unit.'}>
          <Input {...field('costPrice')} placeholder="0.00" inputMode="decimal" leading={<span className="text-[15px]">₦</span>} />
        </FormField>
        <FormField label="Selling price" htmlFor="item-sellingPrice" error={errors.sellingPrice} hint={marginHint}>
          <Input {...field('sellingPrice')} placeholder="0.00" inputMode="decimal" leading={<span className="text-[15px]">₦</span>} />
        </FormField>
      </div>

      {isService ? (
        <p className="rounded-lg bg-muted/60 px-3.5 py-3 text-[13px] text-muted-foreground">Services carry no stock, so there is nothing to count or reorder.</p>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            {values.variants.length === 0 && (
              <FormField label="Quantity in stock" htmlFor="item-quantity" error={errors.quantity}>
                <Input {...field('quantity')} placeholder="0" inputMode="numeric" />
              </FormField>
            )}
            <FormField label="Reorder level" htmlFor="item-reorderLevel" error={errors.reorderLevel} hint="We flag the item as Low Stock at or below this number.">
              <Input {...field('reorderLevel')} placeholder="e.g. 5" inputMode="numeric" />
            </FormField>
          </div>
          <VariantsEditor values={values} errors={errors} onChange={patch} onBlur={() => touched && setErrors(validateItem(values, false))} />
        </>
      )}
    </SlideOver>
  )
}
