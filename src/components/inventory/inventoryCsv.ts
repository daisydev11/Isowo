import type { ProductInput } from '@/services'
import type { Product } from '@/types'
import { toCsv } from '@/utils/csv'
import { productStock } from '@/utils/stock'

export const CSV_HEADERS = ['Name', 'Type', 'SKU', 'Category', 'Description', 'Cost Price', 'Selling Price', 'Quantity', 'Reorder Level', 'Status', 'Variants']

export function productsToCsv(products: Product[]): string {
  return toCsv(
    CSV_HEADERS,
    products.map((p) => [
      p.name, p.type === 'service' ? 'Service' : 'Product', p.sku ?? '', p.category ?? '', p.description ?? '', p.costPrice, p.sellingPrice,
      p.type === 'service' ? '' : productStock(p), p.type === 'service' ? '' : p.reorderLevel, p.status,
      p.variants.map((v) => `${v.name}: ${v.stock}`).join('; '),
    ]),
  )
}

export const templateCsv = () =>
  toCsv(CSV_HEADERS.slice(0, 9), [
    ['Plain Cotton Tee', 'Product', 'TEE-001', 'Tops', 'Unisex round neck', 3500, 6500, 24, 5],
    ['Hemming and alteration', 'Service', '', 'Tailoring', 'Per garment', 0, 2000, '', ''],
  ])

/** Splits CSV text into rows of cells. Handles quotes, doubled quotes and line breaks inside quotes. */
export function parseCsv(source: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const text = source.replace(/^﻿/, '')
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i += 1 }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  if (cell !== '' || row.length > 0) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

export interface ImportPreview {
  items: ProductInput[]
  /** One line per row we cannot bring in, e.g. "Row 4: no name". */
  problems: string[]
}

const amount = (value: string | undefined) => {
  const cleaned = (value ?? '').replace(/[,₦\s]/g, '')
  return cleaned === '' ? 0 : Number(cleaned)
}

/** Turns CSV text into items ready to save. Column order does not matter; headers do. */
export function readImport(source: string): ImportPreview {
  const [header, ...lines] = parseCsv(source)
  if (!header) return { items: [], problems: ['The file is empty.'] }
  const index = (name: string) => header.findIndex((h) => h.trim().toLowerCase() === name.toLowerCase())
  const col = { name: index('Name'), type: index('Type'), sku: index('SKU'), category: index('Category'), description: index('Description'), cost: index('Cost Price'), price: index('Selling Price'), quantity: index('Quantity'), reorder: index('Reorder Level') }
  if (col.name < 0 || col.price < 0) return { items: [], problems: ['The file needs at least a "Name" and a "Selling Price" column. Download the template to see the layout.'] }

  const items: ProductInput[] = []
  const problems: string[] = []
  lines.forEach((line, i) => {
    // Our own exports put an apostrophe before cells that start like a formula; take it back off.
    const at = (position: number) => (position < 0 ? '' : (line[position] ?? '').trim().replace(/^'(?=[=+\-@])/, ''))
    const rowNumber = i + 2
    const name = at(col.name)
    const numbers = { cost: amount(at(col.cost)), price: amount(at(col.price)), quantity: amount(at(col.quantity)), reorder: amount(at(col.reorder)) }
    if (!name) return problems.push(`Row ${rowNumber}: no name.`)
    if (Object.values(numbers).some((n) => Number.isNaN(n) || n < 0)) return problems.push(`Row ${rowNumber} (${name}): a price or quantity is not a number.`)
    const service = at(col.type).toLowerCase() === 'service'
    items.push({
      name, type: service ? 'service' : 'product', sku: at(col.sku) || undefined, category: at(col.category) || undefined, description: at(col.description) || undefined,
      costPrice: numbers.cost, sellingPrice: numbers.price, quantity: service ? 0 : Math.round(numbers.quantity), reorderLevel: service ? 0 : Math.round(numbers.reorder), status: 'active',
    })
  })
  return { items, problems }
}
