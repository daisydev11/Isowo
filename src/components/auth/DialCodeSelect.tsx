import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export const DIAL_CODES = [
  { code: '+234', country: 'Nigeria' },
  { code: '+233', country: 'Ghana' },
  { code: '+254', country: 'Kenya' },
  { code: '+27', country: 'South Africa' },
  { code: '+44', country: 'United Kingdom' },
  { code: '+1', country: 'United States' },
]

export function DialCodeSelect({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} fieldSize="lg" className="bg-muted/60 font-semibold" aria-label="Country dial code">
        <SelectValue>{value}</SelectValue>
      </SelectTrigger>
      <SelectContent className="min-w-[13rem]">
        {DIAL_CODES.map((item) => (
          <SelectItem key={item.code} value={item.code}>{item.code} {item.country}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
