import type { ProductInput, VariantInput } from '@/services'
import type { Product, ProductStatus, ProductType, ProductVariant } from '@/types'
import { newId } from '@/utils/id'

export interface VariantRow {
  key: string
  values: [string, string]
  stock: string
  price: string
  /** The saved variant this row edits, so its id, SKU and cost survive a save. */
  source?: ProductVariant
}

export interface ItemFormValues {
  name: string
  imageUrl: string
  sku: string
  category: string
  type: ProductType
  description: string
  quantity: string
  costPrice: string
  sellingPrice: string
  reorderLevel: string
  optionNames: [string, string]
  variants: VariantRow[]
}

/** Keyed by field id suffix: the input for `name` has the id `item-name`. */
export type ItemFormErrors = Record<string, string>

export const emptyItem = (): ItemFormValues => ({
  name: '', imageUrl: '', sku: '', category: '', type: 'product', description: '', quantity: '', costPrice: '', sellingPrice: '', reorderLevel: '',
  optionNames: ['', ''], variants: [],
})

export const newVariantRow = (): VariantRow => ({ key: newId(), values: ['', ''], stock: '', price: '' })

const text = (value: number | undefined) => (value === undefined ? '' : String(value))

export function itemFromProduct(product: Product): ItemFormValues {
  const names = Object.keys(product.variants[0]?.options ?? {})
  const optionNames: [string, string] = [names[0] ?? (product.variants.length ? 'Option' : ''), names[1] ?? '']
  return {
    name: product.name, imageUrl: product.imageUrl ?? '', sku: product.sku ?? '', category: product.category ?? '', type: product.type,
    description: product.description ?? '', quantity: text(product.quantity), costPrice: text(product.costPrice), sellingPrice: text(product.sellingPrice),
    reorderLevel: text(product.reorderLevel), optionNames,
    variants: product.variants.map((v) => ({
      key: v.id, source: v, stock: text(v.stock), price: text(v.sellingPrice),
      values: [v.options[optionNames[0]] ?? v.name, optionNames[1] ? (v.options[optionNames[1]] ?? '') : ''],
    })),
  }
}

/** Reads a typed amount. Blank is null; anything that is not a number is NaN. */
export function toNumber(value: string): number | null {
  const trimmed = value.replace(/[,₦\s]/g, '')
  return trimmed === '' ? null : Number(trimmed)
}

function checkNumber(errors: ItemFormErrors, key: string, value: string, label: string, whole = false) {
  const n = toNumber(value)
  if (n === null) return
  if (Number.isNaN(n) || n < 0) errors[key] = `${label} must be a number, zero or more.`
  else if (whole && !Number.isInteger(n)) errors[key] = `${label} must be a whole number.`
}

/** A draft only needs a name and sane numbers. A live item also needs a selling price. */
export function validateItem(values: ItemFormValues, draft: boolean): ItemFormErrors {
  const errors: ItemFormErrors = {}
  if (!values.name.trim()) errors.name = 'Give the item a name.'
  checkNumber(errors, 'costPrice', values.costPrice, 'Cost price')
  if (!draft && toNumber(values.sellingPrice) === null) errors.sellingPrice = 'Enter the price you sell this for.'
  else checkNumber(errors, 'sellingPrice', values.sellingPrice, 'Selling price')
  if (values.type === 'service') return errors

  if (values.variants.length === 0) checkNumber(errors, 'quantity', values.quantity, 'Quantity', true)
  checkNumber(errors, 'reorderLevel', values.reorderLevel, 'Reorder level', true)
  if (values.variants.length > 0 && !values.optionNames[0].trim()) errors['option-0'] = 'Name the option, for example Size.'
  const seen = new Set<string>()
  for (const row of values.variants) {
    const first = row.values[0].trim()
    const second = values.optionNames[1].trim() ? row.values[1].trim() : ''
    const id = `${first.toLowerCase()}|${second.toLowerCase()}`
    if (!first) errors[`variant-${row.key}-value`] = 'Enter a value.'
    else if (values.optionNames[1].trim() && !second) errors[`variant-${row.key}-value2`] = 'Enter a value.'
    else if (seen.has(id)) errors[`variant-${row.key}-value`] = 'This variant is listed twice.'
    seen.add(id)
    checkNumber(errors, `variant-${row.key}-stock`, row.stock, 'Stock', true)
    checkNumber(errors, `variant-${row.key}-price`, row.price, 'Price')
  }
  return errors
}

export function itemToInput(values: ItemFormValues, status: ProductStatus): ProductInput {
  const service = values.type === 'service'
  const [firstName, secondName] = values.optionNames.map((n) => n.trim())
  const variants: VariantInput[] = service
    ? []
    : values.variants.map((row) => {
        const first = row.values[0].trim()
        const second = secondName ? row.values[1].trim() : ''
        return {
          ...row.source,
          name: [first, second].filter(Boolean).join(' / '),
          options: { [firstName || 'Option']: first, ...(second ? { [secondName]: second } : {}) },
          stock: toNumber(row.stock) ?? 0,
          sellingPrice: toNumber(row.price) ?? undefined,
        }
      })
  return {
    name: values.name.trim(), type: values.type, status,
    sku: values.sku.trim() || undefined, category: values.category.trim() || undefined,
    description: values.description.trim() || undefined, imageUrl: values.imageUrl || undefined,
    costPrice: toNumber(values.costPrice) ?? 0, sellingPrice: toNumber(values.sellingPrice) ?? 0,
    quantity: service || variants.length > 0 ? 0 : (toNumber(values.quantity) ?? 0),
    reorderLevel: service ? 0 : (toNumber(values.reorderLevel) ?? 0),
    variants,
  }
}

/** Shrinks a chosen picture to a small JPEG data URL so it fits in browser storage. */
export function readImageFile(file: File, maxSide = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('Choose a picture file (PNG or JPG).'))
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('We could not read that file.'))
    reader.onload = () => {
      const image = new Image()
      image.onerror = () => reject(new Error('We could not read that picture.'))
      image.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(image.width, image.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(image.width * scale))
        canvas.height = Math.max(1, Math.round(image.height * scale))
        const context = canvas.getContext('2d')
        if (!context) return resolve(String(reader.result))
        context.fillStyle = '#fff'
        context.fillRect(0, 0, canvas.width, canvas.height)
        context.drawImage(image, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      image.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}
