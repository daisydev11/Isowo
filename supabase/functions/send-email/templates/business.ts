/** Emails about the running of a business: payslip ready, low-stock digest, trial ending. */
import { button, escapeHtml, firstName, heading, layout, longDate, money, paragraph, rows, rule } from '../layout.ts'
import type { LowStockDigestData, PayslipReadyData, RenderedEmail, TrialEndingData } from '../types.ts'

const PLAN_LABELS: Record<string, string> = { free: 'Free', solo: 'Solo', staff: 'Staff', multi: 'Multi-store' }

export function payslipReady(data: PayslipReadyData, appUrl: string): RenderedEmail {
  const period = `${longDate(data.period_start)} to ${longDate(data.period_end)}`
  const lines = [
    { label: 'Base salary', value: money(data.base_salary) },
    { label: 'Commission', value: money(data.commission) },
    { label: 'Transport allowance', value: money(data.transport_allowance) },
    { label: 'Deductions', value: `-${money(data.deductions)}` },
    { label: 'Net pay', value: money(data.net_pay), strong: true },
  ]
  const status = data.status === 'paid' ? 'It has been marked as paid.' : 'It has not been marked as paid yet.'
  return {
    subject: `Your payslip from ${data.business_name}: ${money(data.net_pay)}`,
    html: layout({
      title: 'Your payslip is ready',
      preheader: `Net pay ${money(data.net_pay)} for ${period}.`,
      body: [
        heading('Your payslip is ready'),
        paragraph(`Hello ${escapeHtml(firstName(data.staff_name))}. <strong>${escapeHtml(data.business_name)}</strong> has prepared your payslip for ${escapeHtml(period)}. ${escapeHtml(status)}`),
        rows(lines),
        button('See it in Isowo', `${appUrl}/app/my-payroll`),
        rule(),
        paragraph(`If a figure looks wrong, speak to ${escapeHtml(data.business_name)}. Isowo does not set or pay salaries.`, true),
      ].join('\n'),
      footer: `You are receiving this because you are on the team at ${data.business_name}.`,
    }),
    text: [
      'Your payslip is ready', '',
      `Hello ${firstName(data.staff_name)}. ${data.business_name} has prepared your payslip for ${period}. ${status}`, '',
      ...lines.map((l) => `${l.label}: ${l.value}`), '',
      `See it in Isowo: ${appUrl}/app/my-payroll`, '',
      `If a figure looks wrong, speak to ${data.business_name}. Isowo does not set or pay salaries.`,
    ].join('\n'),
  }
}

export function lowStockDigest(data: LowStockDigestData, appUrl: string): RenderedEmail {
  const out = data.items.filter((i) => i.level === 'out')
  const low = data.items.filter((i) => i.level === 'low')
  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
  const summary = [out.length ? `${count(out.length, 'item')} sold out` : '', low.length ? `${count(low.length, 'item')} running low` : ''].filter(Boolean).join(', ')
  const table = rows(data.items.map((i) => ({ label: i.name, value: i.level === 'out' ? 'Sold out' : `${i.left} left (reorder at ${i.reorder_level})` })))
  return {
    subject: `Stock alert at ${data.store_name}: ${summary}`,
    html: layout({
      title: 'Stock alert',
      preheader: `${summary} at ${data.store_name}.`,
      body: [
        heading(`Stock alert at ${data.store_name}`),
        paragraph(`Hello ${escapeHtml(firstName(data.full_name))}. ${escapeHtml(summary)} at <strong>${escapeHtml(data.store_name)}</strong>. Lowest first:`),
        table,
        button('Open Inventory', `${appUrl}/app/inventory`),
        rule(),
        paragraph('You get at most one of these a day for each store. To stop them, turn off "Low stock alerts" in Settings, Business profile, Notifications.', true),
      ].join('\n'),
      footer: `You are receiving this because you own ${data.business_name} on Isowo and low stock alerts are on.`,
    }),
    text: [
      `Stock alert at ${data.store_name}`, '',
      `Hello ${firstName(data.full_name)}. ${summary} at ${data.store_name}. Lowest first:`, '',
      ...data.items.map((i) => `- ${i.name}: ${i.level === 'out' ? 'sold out' : `${i.left} left (reorder at ${i.reorder_level})`}`), '',
      `Open Inventory: ${appUrl}/app/inventory`, '',
      'You get at most one of these a day for each store. To stop them, turn off "Low stock alerts" in Settings, Business profile, Notifications.',
    ].join('\n'),
  }
}

export function trialEnding(data: TrialEndingData, appUrl: string): RenderedEmail {
  const days = `${data.days_left} day${data.days_left === 1 ? '' : 's'}`
  const plan = PLAN_LABELS[data.plan] ?? data.plan
  const grace = data.grace_ends_at ? ` After that, paid tools stay open until ${longDate(data.grace_ends_at)} while you decide.` : ''
  return {
    subject: `Your Isowo trial ends in ${days}`,
    html: layout({
      title: 'Your trial is ending soon',
      preheader: `The free trial for ${data.business_name} ends on ${longDate(data.trial_ends_at)}.`,
      body: [
        heading(`Your trial ends in ${days}`),
        paragraph(`Hello ${escapeHtml(firstName(data.full_name))}. The free trial for <strong>${escapeHtml(data.business_name)}</strong> ends on <strong>${escapeHtml(longDate(data.trial_ends_at))}</strong>.${escapeHtml(grace)}`),
        paragraph(`Your chosen plan is <strong>${escapeHtml(plan)}</strong>. You can change it, or stay on the free plan, in Billing. Your records are kept whichever you choose.`),
        button('Review your plan', `${appUrl}/app/settings/billing`),
      ].join('\n'),
      footer: `You are receiving this because you own ${data.business_name} on Isowo.`,
    }),
    text: [
      `Your trial ends in ${days}`, '',
      `Hello ${firstName(data.full_name)}. The free trial for ${data.business_name} ends on ${longDate(data.trial_ends_at)}.${grace}`, '',
      `Your chosen plan is ${plan}. You can change it, or stay on the free plan, in Billing. Your records are kept whichever you choose.`, '',
      `Review your plan: ${appUrl}/app/settings/billing`,
    ].join('\n'),
  }
}
