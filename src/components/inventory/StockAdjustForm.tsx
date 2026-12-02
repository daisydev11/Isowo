import { useState } from 'react'
import { FormField } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SegmentedControl } from '@/components/ui/segmented'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAppMutation } from '@/hooks/useAppMutation'
import { adjustStock } from '@/services'
import type { Product } from '@/types'
import { formatNumber, plural } from '@/utils/format'
import { productStock } from '@/utils/stock'

const REASONS = { add: ['New delivery', 'Customer return', 'Count correction', 'Other'], remove: ['Damaged or expired', 'Lost or stolen', 'Used in store', 'Count correction', 'Other'] }
type Mode = keyof typeof REASONS

/** Add to or take from stock, always with a reason so the Activity Log explains the change. */
export function StockAdjustForm({ product }: { product: Product }) {
  const [mode, setMode] = useState<Mode>('add')
  const [variantId, setVariantId] = useState(product.variants[0]?.id ?? '')
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState(REASONS.add[0])
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  const variant = product.variants.find((v) => v.id === variantId)
  const current = product.variants.length > 0 ? (variant?.stock ?? 0) : productStock(product)
  const units = Number(amount)
  const valid = amount.trim() !== '' && Number.isInteger(units) && units > 0
  const after = valid ? Math.max(0, current + (mode === 'add' ? units : -units)) : current

  const adjust = useAppMutation(
    (input: { delta: number; reason: string }) => adjustStock(product.id, input.delta, { variantId: variantId || undefined, reason: input.reason }),
    {
      success: (saved, input) => ({
        title: input.delta > 0 ? 'Stock added' : 'Stock removed',
        detail: `${saved.name}${variant ? ` (${variant.name})` : ''}: ${plural(Math.abs(input.delta), 'unit')} ${input.delta > 0 ? 'added' : 'taken off'}.`,
      }),
      errorTitle: 'Stock not adjusted',
      onSuccess: () => { setAmount(''); setNote('') },
    },
  )

  const check = () => {
    const message = valid ? (mode === 'remove' && units > current ? `Only ${formatNumber(current)} in stock to remove.` : null) : 'Enter a whole number above zero.'
    setError(message)
    return !message
  }
  const submit = () => {
    if (!check()) return document.getElementById('adjust-amount')?.focus()
    adjust.mutate({ delta: mode === 'add' ? units : -units, reason: note.trim() ? `${reason}: ${note.trim()}` : reason })
  }

  return (
    <div className="space-y-4">
      <SegmentedControl aria-label="Add or remove stock" size="lg" value={mode} onValueChange={(next) => { setMode(next); setReason(REASONS[next][0]); setError(null) }} options={[{ value: 'add', label: 'Add stock' }, { value: 'remove', label: 'Remove stock' }]} />
      {product.variants.length > 0 && (
        <FormField label="Variant" htmlFor="adjust-variant">
          <Select value={variantId} onValueChange={setVariantId}>
            <SelectTrigger id="adjust-variant"><SelectValue placeholder="Choose a variant" /></SelectTrigger>
            <SelectContent>
              {product.variants.map((v) => <SelectItem key={v.id} value={v.id}>{v.name} · {formatNumber(v.stock)} in stock</SelectItem>)}
            </SelectContent>
          </Select>
        </FormField>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Quantity" htmlFor="adjust-amount" error={error} hint={`${formatNumber(current)} now, ${formatNumber(after)} after`}>
          <Input id="adjust-amount" value={amount} onChange={(e) => { setAmount(e.target.value); if (error) setError(null) }} onBlur={() => amount && check()} placeholder="e.g. 12" inputMode="numeric" invalid={Boolean(error)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submit() } }} />
        </FormField>
        <FormField label="Reason" htmlFor="adjust-reason">
          <Select value={reason} onValueChange={setReason}>
            <SelectTrigger id="adjust-reason"><SelectValue /></SelectTrigger>
            <SelectContent>{REASONS[mode].map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
          </Select>
        </FormField>
      </div>
      <FormField label="Note (optional)" htmlFor="adjust-note">
        <Input id="adjust-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Delivery from Balogun market" />
      </FormField>
      <Button className="w-full" loading={adjust.isPending} faded={!valid} onClick={submit}>{mode === 'add' ? 'Add to stock' : 'Remove from stock'}</Button>
    </div>
  )
}
