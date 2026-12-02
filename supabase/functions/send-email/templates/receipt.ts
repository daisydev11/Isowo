/** The customer's copy of a sale. Sent only when a staff member asks, to the address saved on the customer. */
import { dateTime, escapeHtml, heading, layout, money, paragraph, rows, type Row } from '../layout.ts'
import type { ReceiptData, RenderedEmail } from '../types.ts'

const METHODS: Record<string, string> = { cash: 'Cash', transfer: 'Bank transfer', card: 'Card', pos: 'POS terminal', credit: 'On credit' }

export function receipt(data: ReceiptData): RenderedEmail {
  const sale = data.sale
  const when = dateTime(sale.created_at)
  const items: Row[] = sale.items.map((i) => ({
    label: `${i.quantity} x ${i.name}${i.variant_name ? ` (${i.variant_name})` : ''}`,
    value: money(i.line_total),
  }))
  const totals: Row[] = [
    { label: 'Subtotal', value: money(sale.subtotal) },
    ...(Number(sale.discount_amount) > 0 ? [{ label: 'Discount', value: `-${money(sale.discount_amount)}` }] : []),
    ...(data.show_tax ? sale.tax_lines.map((t) => ({ label: `${t.name} (${Number(t.rate)}%)`, value: money(t.amount) })) : []),
    { label: 'Total', value: money(sale.total), strong: true },
    { label: 'Paid', value: money(sale.amount_paid) },
    ...(Number(sale.balance) > 0 ? [{ label: 'Balance to pay', value: money(sale.balance) }] : []),
  ]
  const paid = sale.payments.map((p) => `${METHODS[p.method] ?? p.method} ${money(p.amount)}`).join(', ')
  const contact = [data.business_address, data.business_phone].filter(Boolean).join(' · ')
  return {
    subject: `Receipt ${sale.receipt_no} from ${data.business_name}`,
    html: layout({
      title: `Receipt ${sale.receipt_no}`,
      preheader: `${money(sale.total)} at ${data.business_name} on ${when}.`,
      body: [
        heading(`Receipt from ${data.business_name}`),
        data.receipt_header ? paragraph(escapeHtml(data.receipt_header)) : '',
        paragraph(`Receipt <strong>${escapeHtml(sale.receipt_no)}</strong> · ${escapeHtml(when)}<br>Customer: ${escapeHtml(sale.customer_name)} · Served by ${escapeHtml(sale.billed_by_name)}`, true),
        rows(items),
        rows(totals),
        paid ? paragraph(`Paid by: ${escapeHtml(paid)}`, true) : '',
        sale.note ? paragraph(`Note: ${escapeHtml(sale.note)}`, true) : '',
        data.receipt_footer ? paragraph(escapeHtml(data.receipt_footer)) : '',
        contact ? paragraph(escapeHtml(contact), true) : '',
      ].filter(Boolean).join('\n'),
      footer: `${data.business_name} sent you this receipt using Isowo. Questions about the sale go to ${data.business_name}.`,
    }),
    text: [
      `Receipt from ${data.business_name}`,
      data.receipt_header ?? '', '',
      `Receipt ${sale.receipt_no} - ${when}`,
      `Customer: ${sale.customer_name} - Served by ${sale.billed_by_name}`, '',
      ...items.map((r) => `${r.label}: ${r.value}`), '',
      ...totals.map((r) => `${r.label}: ${r.value}`),
      paid ? `Paid by: ${paid}` : '',
      sale.note ? `Note: ${sale.note}` : '', '',
      data.receipt_footer ?? '',
      contact,
    ].filter((line, i, all) => line !== '' || all[i - 1] !== '').join('\n').trim(),
  }
}
