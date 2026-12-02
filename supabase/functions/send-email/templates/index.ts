import type { PreparedEmail, RenderedEmail } from '../types.ts'
import { passwordChanged, staffInvite, welcome } from './account.ts'
import { lowStockDigest, payslipReady, trialEnding } from './business.ts'
import { receipt } from './receipt.ts'

/** Turns the data the database handed back into a subject, an HTML body and a plain-text body. */
export function render(email: PreparedEmail, appUrl: string): RenderedEmail {
  switch (email.kind) {
    case 'welcome': return welcome(email.data, appUrl)
    case 'staff_invite': return staffInvite(email.data, appUrl)
    case 'password_changed': return passwordChanged(email.data, appUrl)
    case 'payslip_ready': return payslipReady(email.data, appUrl)
    case 'low_stock_digest': return lowStockDigest(email.data, appUrl)
    case 'trial_ending': return trialEnding(email.data, appUrl)
    case 'receipt': return receipt(email.data)
  }
}
