import type { Payslip } from '@/types'
import { downloadTextFile } from '@/utils/csv'
import { formatDate, formatMoney } from '@/utils/format'

export function periodLabel(payslip: Payslip): string {
  return new Date(payslip.periodEnd).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
}

const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch] ?? ch)

/** Saves the payslip as a small printable page (open it, then print or save as PDF). */
export function downloadPayslip(payslip: Payslip, staffName: string, businessName: string): void {
  const line = (label: string, amount: number, sign = '') => `<tr><td>${label}</td><td class="n">${sign}${formatMoney(amount)}</td></tr>`
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Payslip ${escapeHtml(periodLabel(payslip))}</title>
<style>body{font-family:system-ui,sans-serif;color:#1a1430;max-width:560px;margin:40px auto;padding:0 20px}h1{font-size:22px;margin:0}p{color:#5b5670;margin:4px 0 0}
table{width:100%;border-collapse:collapse;margin-top:24px}td{padding:10px 0;border-bottom:1px solid #e6e3ee}.n{text-align:right;font-variant-numeric:tabular-nums}
.t td{font-weight:700;font-size:18px;border-bottom:0}small{display:block;margin-top:28px;color:#5b5670}</style></head><body>
<h1>${escapeHtml(businessName)}</h1><p>Payslip for ${escapeHtml(periodLabel(payslip))}</p>
<p>${escapeHtml(staffName)} · ${formatDate(payslip.periodStart)} to ${formatDate(payslip.periodEnd)}</p>
<table>${line('Base salary', payslip.baseSalary)}${line('Commission', payslip.commission)}${line('Transport allowance', payslip.transportAllowance)}${line('Deductions', payslip.deductions, '-')}
<tr class="t"><td>Net pay</td><td class="n">${formatMoney(payslip.netPay)}</td></tr></table>
<small>Status: ${payslip.status === 'paid' ? `Paid${payslip.paidAt ? ` on ${formatDate(payslip.paidAt)}` : ''}` : 'Pending'} · Made with Isowo</small>
</body></html>`
  downloadTextFile(`payslip-${payslip.periodEnd.slice(0, 7)}.html`, html, 'text/html;charset=utf-8')
}
