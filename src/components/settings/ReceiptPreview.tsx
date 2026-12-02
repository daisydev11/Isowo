import { formatMoney } from '@/utils/format'

export interface ReceiptPreviewProps {
  businessName: string
  logoUrl?: string
  header: string
  footer: string
  showLogo: boolean
  showTax: boolean
}

/** A small paper receipt with example lines, so changes can be seen before saving. */
export function ReceiptPreview({ businessName, logoUrl, header, footer, showLogo, showTax }: ReceiptPreviewProps) {
  const lines = [{ name: 'Example item × 2', amount: 3000 }, { name: 'Another item × 1', amount: 1500 }]
  const subtotal = lines.reduce((sum, line) => sum + line.amount, 0)
  const tax = showTax ? subtotal * 0.075 : 0
  return (
    <div className="mx-auto w-full max-w-[260px] rounded-lg border border-dashed border-input/60 bg-background p-4 font-mono text-xs leading-5" aria-label="Receipt preview">
      <div className="text-center">
        {showLogo && (logoUrl
          ? <img src={logoUrl} alt="" className="mx-auto mb-2 size-10 rounded-md object-cover" />
          : <span className="mx-auto mb-2 flex size-10 items-center justify-center rounded-md bg-primary-soft text-[10px] font-semibold text-primary">LOGO</span>)}
        <p className="text-sm font-semibold">{businessName}</p>
        {header && <p className="whitespace-pre-line text-muted-foreground">{header}</p>}
      </div>
      <div className="my-3 border-t border-dashed border-input/60" />
      {lines.map((line) => <p key={line.name} className="flex justify-between gap-2"><span>{line.name}</span><span>{formatMoney(line.amount, { compact: true })}</span></p>)}
      <div className="my-3 border-t border-dashed border-input/60" />
      {showTax && <p className="flex justify-between gap-2 text-muted-foreground"><span>Tax (example 7.5%)</span><span>{formatMoney(tax)}</span></p>}
      <p className="flex justify-between gap-2 font-semibold"><span>Total</span><span>{formatMoney(subtotal + tax)}</span></p>
      {footer && <p className="mt-3 whitespace-pre-line text-center text-muted-foreground">{footer}</p>}
    </div>
  )
}
