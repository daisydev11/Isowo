import { PAYMENT_METHOD_LABELS, type Sale } from '@/types'
import { downloadTextFile } from '@/utils/csv'
import { formatDate, formatMoney, formatTime } from '@/utils/format'
import { notify } from '@/utils/toast'
import { PAYMENT_STATUS_LABELS } from './cart'

export interface ReceiptParty {
  businessName: string
  storeName: string
  address?: string
  phone?: string
  email?: string
  logoUrl?: string
  footer: string
}

const PRINT_ROOT_ID = 'receipt-print-root'
/* Only the copied receipt reaches the printer; the app itself is hidden. */
const PRINT_CSS = `
#${PRINT_ROOT_ID} { display: none; }
@media print {
  body > *:not(#${PRINT_ROOT_ID}) { display: none !important; }
  #${PRINT_ROOT_ID} { display: block; max-width: 420px; margin: 0 auto; }
  #${PRINT_ROOT_ID} > div { border: 0 !important; }
  @page { margin: 12mm; }
}`

/** Prints one receipt: copies it into a print-only holder, then opens the browser's print dialog. */
export function printReceiptNode(node: HTMLElement): void {
  document.getElementById(PRINT_ROOT_ID)?.remove()
  const root = document.createElement('div')
  root.id = PRINT_ROOT_ID
  // Receipts always print dark on white, whatever theme the app is in.
  root.className = 'force-light bg-white text-foreground'
  const style = document.createElement('style')
  style.textContent = PRINT_CSS
  root.append(style, node.cloneNode(true))
  document.body.appendChild(root)
  const cleanUp = () => { root.remove(); window.removeEventListener('afterprint', cleanUp) }
  window.addEventListener('afterprint', cleanUp)
  window.print()
}

const esc = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** A self-contained HTML copy of the receipt that opens and prints in any browser. */
export function receiptHtml(sale: Sale, party: ReceiptParty): string {
  const row = (label: string, value: string, bold = false) => `<tr${bold ? ' class="total"' : ''}><td>${esc(label)}</td><td class="r">${esc(value)}</td></tr>`
  const status = sale.status === 'completed' ? PAYMENT_STATUS_LABELS[sale.paymentStatus] : sale.status === 'voided' ? 'Voided' : 'Returned'
  const items = sale.items
    .map((i) => `<tr><td>${esc(i.name)}${i.variantName ? `<br><small>${esc(i.variantName)}</small>` : ''}<br><small>${esc(formatMoney(i.unitPrice))} each</small></td><td class="c">${i.quantity}</td><td class="r">${esc(formatMoney(i.lineTotal))}</td></tr>`)
    .join('')
  const contact = [party.phone, party.email].filter(Boolean).join(' · ')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Receipt ${esc(sale.receiptNo)}</title>
<style>
body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#1c1b22;margin:0;padding:24px;background:#fff;font-size:14px;line-height:1.45}
main{max-width:380px;margin:0 auto}
h1{font-size:20px;margin:0;text-align:center}
p.c,.head p{text-align:center;margin:2px 0;color:#55525f}
table{width:100%;border-collapse:collapse;margin-top:12px}
td,th{padding:6px 0;vertical-align:top;text-align:left}
th{font-size:11px;text-transform:uppercase;letter-spacing:.6px;color:#55525f;border-bottom:1px solid #ddd}
.items td{border-bottom:1px solid #eee}
.r{text-align:right}.c{text-align:center}
small{color:#55525f}
.total td{font-weight:700;font-size:16px;border-top:1px solid #ddd}
.bar{border-top:1px dashed #bbb;border-bottom:1px dashed #bbb;padding:8px 0;margin-top:12px;text-align:center;font-weight:600}
.foot{border-top:1px dashed #bbb;margin-top:16px;padding-top:10px;text-align:center;color:#55525f}
</style></head><body><main>
<div class="head"><h1>${esc(party.businessName)}</h1>
${party.storeName !== party.businessName ? `<p>${esc(party.storeName)}</p>` : ''}${party.address ? `<p>${esc(party.address)}</p>` : ''}${contact ? `<p>${esc(contact)}</p>` : ''}</div>
<div class="bar">${esc(sale.receiptNo)} · ${esc(status)}</div>
<table>${row('Date', `${formatDate(sale.createdAt)}, ${formatTime(sale.createdAt)}`)}${row('Customer', sale.customerName)}${row('Billed by', sale.billedByName)}</table>
<table class="items"><thead><tr><th>Item</th><th class="c">Qty</th><th class="r">Amount</th></tr></thead><tbody>${items}</tbody></table>
<table>${row('Subtotal', formatMoney(sale.subtotal))}${sale.discountAmount > 0 ? row('Discount', `-${formatMoney(sale.discountAmount)}`) : ''}${sale.taxLines.map((t) => row(`${t.name} (${t.rate}%)`, formatMoney(t.amount))).join('')}${row('Total', formatMoney(sale.total), true)}${row('Paid', formatMoney(sale.amountPaid))}${row('Balance', formatMoney(sale.balance))}</table>
${sale.payments.length ? `<table><thead><tr><th>Payments</th><th></th></tr></thead><tbody>${sale.payments.map((p) => row(`${PAYMENT_METHOD_LABELS[p.method]} · ${formatDate(p.paidAt)}`, formatMoney(p.amount))).join('')}</tbody></table>` : ''}
${sale.note ? `<p><strong>Note:</strong> ${esc(sale.note)}</p>` : ''}
${party.footer ? `<p class="foot">${esc(party.footer)}</p>` : ''}
</main></body></html>`
}

export function downloadReceipt(sale: Sale, party: ReceiptParty): void {
  downloadTextFile(`receipt-${sale.receiptNo}.html`, receiptHtml(sale, party), 'text/html;charset=utf-8')
  notify.success('Receipt downloaded', `${sale.receiptNo} was saved to your device.`)
}
