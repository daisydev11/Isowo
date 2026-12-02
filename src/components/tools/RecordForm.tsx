import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FormField, SlideOver } from '@/components/shared'
import { Input, Textarea } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAppMutation } from '@/hooks/useAppMutation'
import { createToolRecord, updateToolRecord } from '@/services'
import type { ToolRecord, ToolRecordInput, ToolRecordKind } from '@/types'
import { dayKey } from '@/utils/date'
import type { CatalogueOption } from './catalogue'
import { blankLine, RecordLinesEditor, type DraftLine } from './RecordLinesEditor'

export interface RecordFormConfig {
  kind: ToolRecordKind
  /** "purchase order", "quote", "booking", "stock transfer" */
  noun: string
  partyLabel: string
  partyPlaceholder: string
  /** Shown under the party field when there is nobody to choose. */
  partyEmpty: ReactNode
  dateLabel: string
  dateType: 'date' | 'datetime-local'
  linesLabel: string
  priceFrom?: 'cost' | 'price'
  priceLabel?: string
  /** Stock transfers cannot send more than is on the shelf. */
  capToStock?: boolean
}

export interface RecordFormProps {
  config: RecordFormConfig
  open: boolean
  onOpenChange: (open: boolean) => void
  record: ToolRecord | null
  parties: { id: string; name: string }[]
  options: CatalogueOption[]
  /** Pre-selects a supplier or customer on a new record. */
  defaultPartyId?: string
}

function toField(iso: string, type: RecordFormConfig['dateType']): string {
  const d = new Date(iso)
  return type === 'date' ? dayKey(d) : `${dayKey(d)}T${`${d.getHours()}`.padStart(2, '0')}:${`${d.getMinutes()}`.padStart(2, '0')}`
}
const fromField = (value: string, type: RecordFormConfig['dateType']) => new Date(type === 'date' ? `${value}T12:00` : value).toISOString()
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

export function RecordForm({ config, open, onOpenChange, record, parties, options, defaultPartyId }: RecordFormProps) {
  const [partyId, setPartyId] = useState('')
  const [date, setDate] = useState('')
  const [lines, setLines] = useState<DraftLine[]>([blankLine()])
  const [note, setNote] = useState('')
  const [touched, setTouched] = useState(false)
  const dateRef = useRef<HTMLInputElement>(null)
  const partyRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    setPartyId(record?.partyId ?? defaultPartyId ?? (parties.length === 1 ? parties[0].id : ''))
    setDate(record ? toField(record.date, config.dateType) : '')
    setLines(record ? record.lines.map((l) => ({ key: l.id, item: l.productId ? `${l.productId}|${l.variantId ?? ''}` : '', name: l.name, quantity: String(l.quantity), price: String(l.unitPrice) })) : [blankLine()])
    setNote(record?.note ?? '')
    setTouched(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, record])

  const filled = lines.filter((l) => l.item)
  const overStock = config.capToStock ? filled.find((l) => Number(l.quantity) > (options.find((o) => o.value === l.item)?.stock ?? 0)) : undefined
  const errors = {
    party: !partyId ? `Choose a ${config.partyLabel.toLowerCase()}` : null,
    date: !date ? `Choose the ${config.dateLabel.toLowerCase()}` : null,
    lines: filled.length === 0 ? 'Choose at least one item' : filled.some((l) => !(Number(l.quantity) > 0)) ? 'Every item needs a quantity above zero' : overStock ? `You only have ${options.find((o) => o.value === overStock.item)?.stock ?? 0} of ${overStock.name} to send` : null,
  }
  const invalid = Boolean(errors.party || errors.date || errors.lines)

  const save = useAppMutation(
    (input: ToolRecordInput) => (record ? updateToolRecord(record.id, input) : createToolRecord(input)),
    {
      success: (saved) => ({ title: `${capital(config.noun)} ${record ? 'updated' : 'saved'}`, detail: `${saved.number} for ${saved.partyName}.` }),
      errorTitle: `${capital(config.noun)} not saved`,
      onSuccess: () => onOpenChange(false),
    },
  )
  const submit = () => {
    setTouched(true)
    if (invalid) { if (errors.party) partyRef.current?.focus(); else if (errors.date) dateRef.current?.focus(); return }
    save.mutate({
      kind: config.kind, partyId, partyName: parties.find((p) => p.id === partyId)?.name ?? record?.partyName ?? '', date: fromField(date, config.dateType), note,
      lines: filled.map((l) => {
        const [productId, variantId] = l.item.split('|')
        return { productId, variantId: variantId || undefined, name: l.name, quantity: Number(l.quantity), unitPrice: Number(l.price) || 0 }
      }),
    })
  }

  return (
    <SlideOver open={open} onOpenChange={onOpenChange} wide title={record ? `Edit ${record.number}` : `New ${config.noun}`} onSubmit={submit} submitLabel={record ? 'Save changes' : `Save ${config.noun}`} submitting={save.isPending} submitFaded={invalid}>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label={config.partyLabel} htmlFor="record-party" error={touched ? errors.party : null} hint={parties.length === 0 ? config.partyEmpty : undefined}>
          <Select value={partyId} onValueChange={setPartyId}>
            <SelectTrigger ref={partyRef} id="record-party" invalid={touched && Boolean(errors.party)}><SelectValue placeholder={config.partyPlaceholder} /></SelectTrigger>
            <SelectContent>{parties.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
          </Select>
        </FormField>
        <FormField label={config.dateLabel} htmlFor="record-date" error={touched ? errors.date : null}>
          <Input ref={dateRef} id="record-date" type={config.dateType} placeholder="Pick a date" value={date} invalid={touched && Boolean(errors.date)} onBlur={() => setTouched(true)} onChange={(e) => setDate(e.target.value)} />
        </FormField>
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold">{config.linesLabel}</p>
        <RecordLinesEditor lines={lines} onChange={setLines} options={options} priceFrom={config.priceFrom} priceLabel={config.priceLabel} showStock={config.capToStock || config.kind === 'purchase-order'} error={touched ? errors.lines : null} />
      </div>
      <FormField label="Note (optional)" htmlFor="record-note">
        <Textarea id="record-note" placeholder="Anything worth remembering about this one" value={note} onChange={(e) => setNote(e.target.value)} />
      </FormField>
    </SlideOver>
  )
}
