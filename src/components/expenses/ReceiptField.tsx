import { FileText, Paperclip, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'

export interface Receipt {
  name: string
  url: string
}

/** Receipts are kept as data URLs, so the limit protects browser storage. */
const MAX_BYTES = 1_500_000

export function ReceiptField({ value, onChange }: { value: Receipt | null; onChange: (receipt: Receipt | null) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)

  const pick = (file: File | undefined) => {
    if (!file) return
    if (file.size > MAX_BYTES) {
      setError('That file is over 1.5 MB. Choose a smaller photo or PDF.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setError(null)
      onChange({ name: file.name, url: String(reader.result) })
    }
    reader.onerror = () => setError('We could not read that file. Try another one.')
    reader.readAsDataURL(file)
  }

  const isImage = value?.url.startsWith('data:image/')
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">Receipt <span className="font-normal text-muted-foreground">(optional)</span></p>
      <input
        ref={input}
        id="expense-receipt"
        type="file"
        accept="image/*,application/pdf"
        className="sr-only"
        aria-label="Upload a receipt"
        onChange={(event) => { pick(event.target.files?.[0]); event.target.value = '' }}
      />
      {value ? (
        <div className="flex items-center gap-3 rounded-lg border border-card-border bg-card p-3">
          {isImage ? (
            <img src={value.url} alt={`Receipt: ${value.name}`} className="size-16 shrink-0 rounded-md border border-border object-cover" />
          ) : (
            <span className="flex size-16 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary"><FileText className="size-6" /></span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{value.name}</p>
            <a href={value.url} target="_blank" rel="noreferrer" download={value.name} className="text-[13px] font-semibold text-primary hover:underline">Open receipt</a>
          </div>
          <Button variant="ghost" size="icon-sm" aria-label="Remove receipt" onClick={() => onChange(null)}><Trash2 /></Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="flex w-full flex-col items-center gap-1.5 rounded-lg border border-dashed border-input/70 bg-background px-4 py-6 text-center transition-colors hover:border-primary hover:bg-primary-soft/40"
        >
          <Paperclip className="size-5 text-muted-foreground" />
          <span className="text-sm font-semibold">Attach a photo or PDF</span>
          <span className="text-[13px] text-muted-foreground">Up to 1.5 MB</span>
        </button>
      )}
      {error && <p role="alert" className="mt-1.5 text-[13px] font-medium text-destructive dark:text-red-300">{error}</p>}
    </div>
  )
}
