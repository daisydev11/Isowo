import { ImagePlus, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { initials } from '@/utils/format'

const MAX_BYTES = 400 * 1024

export interface LogoUploadProps {
  value: string | undefined
  businessName: string
  onChange: (dataUrl: string | undefined) => void
}

/** Picks an image file and turns it into a data URL the business record can hold. */
export function LogoUpload({ value, businessName, onChange }: LogoUploadProps) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)

  const onFile = (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return setError('Choose an image file, such as a PNG or JPG.')
    if (file.size > MAX_BYTES) return setError('That image is over 400 KB. Choose a smaller one.')
    const reader = new FileReader()
    reader.onload = () => { setError(null); onChange(typeof reader.result === 'string' ? reader.result : undefined) }
    reader.onerror = () => setError('We could not read that file. Try another image.')
    reader.readAsDataURL(file)
  }

  return (
    <div>
      <span className="mb-2 block text-sm font-semibold">Logo</span>
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-card-border bg-primary-soft text-xl font-semibold text-primary">
          {value ? <img src={value} alt={`${businessName} logo`} className="size-full object-cover" /> : initials(businessName || 'Isowo')}
        </span>
        <div className="flex flex-wrap gap-2">
          <input
            ref={input}
            id="profile-logo"
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label="Upload logo"
            onChange={(event) => { onFile(event.target.files?.[0]); event.target.value = '' }}
          />
          <Button variant="outline" size="sm" onClick={() => input.current?.click()}><ImagePlus /> {value ? 'Replace logo' : 'Upload logo'}</Button>
          {value && <Button variant="ghost" size="sm" onClick={() => { setError(null); onChange(undefined) }}><Trash2 /> Remove</Button>}
        </div>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-[13px] font-medium text-destructive dark:text-red-300">{error}</p>
      ) : (
        <p className="mt-2 text-[13px] text-muted-foreground">Square images look best. PNG or JPG, up to 400 KB. It prints on receipts and shows in the top bar.</p>
      )}
    </div>
  )
}
