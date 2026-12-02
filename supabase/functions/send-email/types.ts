/**
 * The contract between the app and the send-email function.
 * This file has no imports on purpose: the React app imports these types too.
 */

/** What the app sends. It names things by id only; the server looks up who receives the email and what it says. */
export type EmailRequest =
  | { kind: 'welcome'; businessId: string }
  | { kind: 'staff_invite'; businessId: string; staffId: string }
  | { kind: 'password_changed' }
  | { kind: 'payslip_ready'; businessId: string; payslipId: string }
  | { kind: 'low_stock_digest'; businessId: string; storeId: string }
  | { kind: 'trial_ending'; businessId: string }
  | { kind: 'receipt'; businessId: string; saleId: string }

export type EmailKind = EmailRequest['kind']

export const EMAIL_KINDS: EmailKind[] = ['welcome', 'staff_invite', 'password_changed', 'payslip_ready', 'low_stock_digest', 'trial_ending', 'receipt']

/** What the function answers. `sent: false` is not an error: the email was not due (already sent, switched off ...). */
export type EmailResponse =
  | { sent: true }
  | { sent: false; reason: string }
  | { error: { code: string; message: string } }

/** What the database hands back for each kind (public.prepare_email, the `data` field). */
export interface WelcomeData { full_name: string; business_name: string; trial_ends_at: string | null }
export interface StaffInviteData { staff_name: string; business_name: string; role: string; invited_by: string | null; email: string }
export interface PasswordChangedData { full_name: string; changed_at: string }
export interface PayslipReadyData {
  staff_name: string; business_name: string; period_start: string; period_end: string
  base_salary: number; commission: number; transport_allowance: number; deductions: number; net_pay: number; status: 'pending' | 'paid'
}
export interface LowStockItem { name: string; left: number; reorder_level: number; level: 'low' | 'out' }
export interface LowStockDigestData { full_name: string; business_name: string; store_name: string; items: LowStockItem[] }
export interface TrialEndingData { full_name: string; business_name: string; plan: string; trial_ends_at: string; grace_ends_at: string | null; days_left: number }
export interface ReceiptSaleItem { name: string; variant_name: string | null; quantity: number; unit_price: number; line_total: number }
export interface ReceiptSale {
  receipt_no: string; customer_name: string; billed_by_name: string; created_at: string
  subtotal: number; discount_amount: number; tax_amount: number; total: number; amount_paid: number; balance: number; note: string | null
  items: ReceiptSaleItem[]
  tax_lines: { name: string; rate: number; amount: number }[]
  payments: { method: string; amount: number; paid_at: string }[]
}
export interface ReceiptData {
  business_name: string; business_phone: string | null; business_address: string | null; store_name: string
  receipt_header: string | null; receipt_footer: string | null; show_tax: boolean; sale: ReceiptSale
}

export interface EmailDataByKind {
  welcome: WelcomeData
  staff_invite: StaffInviteData
  password_changed: PasswordChangedData
  payslip_ready: PayslipReadyData
  low_stock_digest: LowStockDigestData
  trial_ending: TrialEndingData
  receipt: ReceiptData
}

/** A rendered email, ready for a provider. */
export interface RenderedEmail { subject: string; html: string; text: string }

/** The gate's answer when an email should go out. */
export type PreparedEmail = { [K in EmailKind]: { kind: K; logId: string; to: string; toName: string; data: EmailDataByKind[K] } }[EmailKind]
