/** Store settings: plain columns in the database, nested groups in the app. */
import type { BankAccount, ID, PaymentMethod, StoreSettings } from '@/types'
import { newId } from '@/utils/id'
import { ServiceError } from '../errors'
import { db, opt, run } from './core'

export interface StoreSettingsRow {
  store_id: string; receipt_header: string | null; receipt_footer: string; show_logo_on_receipt: boolean; show_tax_on_receipt: boolean; low_stock_alerts: boolean
  default_reorder_level: number; loyalty_enabled: boolean; loyalty_points_per_thousand: number | string; attendance_enabled: boolean; opening_time: string; closing_time: string | null
  late_after_minutes: number; require_location: boolean; work_days: number[]; pay_day: number; commission_enabled: boolean; late_penalty: number | string
  credit_reminders: StoreSettings['creditReminders']; accepted_methods: PaymentMethod[]; payment_provider: string | null
}
export interface BankAccountRow { id: string; store_id: string; bank_name: string; account_name: string; account_number: string; is_default: boolean }

/** The database sends 08:00:00; the forms use 08:00. */
const hhmm = (time: string | null): string | undefined => (time ? time.slice(0, 5) : undefined)

export function toStoreSettings(r: StoreSettingsRow, accounts: BankAccountRow[]): StoreSettings {
  const bankAccounts: BankAccount[] = accounts.map((a) => ({ id: a.id, bankName: a.bank_name, accountName: a.account_name, accountNumber: a.account_number, isDefault: a.is_default }))
  const main = bankAccounts.find((a) => a.isDefault) ?? bankAccounts[0]
  return {
    storeId: r.store_id, receiptFooter: r.receipt_footer, receiptHeader: opt(r.receipt_header), showLogoOnReceipt: r.show_logo_on_receipt, showTaxOnReceipt: r.show_tax_on_receipt,
    lowStockAlerts: r.low_stock_alerts, defaultReorderLevel: r.default_reorder_level, loyaltyEnabled: r.loyalty_enabled, loyaltyPointsPerThousand: Number(r.loyalty_points_per_thousand),
    payRules: { payDay: r.pay_day, commissionEnabled: r.commission_enabled, latePenalty: Number(r.late_penalty) },
    attendance: { enabled: r.attendance_enabled, openingTime: hhmm(r.opening_time) ?? '08:00', closingTime: hhmm(r.closing_time), lateAfterMinutes: r.late_after_minutes, requireLocation: r.require_location, workDays: r.work_days },
    creditReminders: r.credit_reminders,
    payments: {
      acceptedMethods: r.accepted_methods, bankName: main?.bankName ?? '', accountName: main?.accountName ?? '', accountNumber: main?.accountNumber ?? '',
      // TODO(owner): confirm the payment providers named in Settings → Payments.
      provider: r.payment_provider ?? 'Provider to be confirmed', bankAccounts,
    },
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Makes the store's bank accounts match the list from the Payments page. */
export async function syncBankAccounts(businessId: ID, storeId: ID, accounts: BankAccount[]): Promise<void> {
  const bad = accounts.find((a) => !/^\d{6,20}$/.test(a.accountNumber.replace(/\s/g, '')))
  if (bad) throw new ServiceError('Account numbers are 6 to 20 digits, with no letters.', 'invalid')
  const rows = accounts.map((a) => ({ id: UUID.test(a.id) ? a.id : newId(), business_id: businessId, store_id: storeId, bank_name: a.bankName.trim(), account_name: a.accountName.trim(), account_number: a.accountNumber.replace(/\s/g, ''), is_default: a.isDefault }))
  const existing = await run<{ id: string }[]>(db().from('bank_accounts').select('id').eq('store_id', storeId))
  const gone = existing.filter((e) => !rows.some((r) => r.id === e.id)).map((e) => e.id)
  if (gone.length > 0) await run(db().from('bank_accounts').delete().eq('store_id', storeId).in('id', gone))
  // Only one account may be the main one at a time: clear the flag first, then set it.
  if (existing.length > 0) await run(db().from('bank_accounts').update({ is_default: false }).eq('store_id', storeId).eq('is_default', true))
  if (rows.length > 0) await run(db().from('bank_accounts').upsert(rows, { onConflict: 'id' }))
}
