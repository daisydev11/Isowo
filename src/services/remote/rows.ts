/** Database rows as the API returns them (snake_case). Only the columns the app reads. */
import type { ActivityAction, ActivityStatus, AttendanceStatus, BusinessSetup, OperatingHours, PartnerKind, PaymentMethod, PaymentStatus, PayslipStatus, PlanId, ProductStatus, ProductType, PromotionType, SaleStatus, StaffAccountStatus, StaffRole, ToolRecordKind, ToolRecordStatus } from '@/types'

type Stamp = { created_at: string; updated_at: string }
export type N = number | string

export interface BusinessRow extends Stamp { id: string; name: string; owner_id: string; email: string | null; phone: string | null; address: string | null; logo_path: string | null; business_type: string | null; operating_hours: OperatingHours | null; setup: BusinessSetup; focus: string[]; show_all_tools: boolean; referred_by_code: string | null }
export interface SubscriptionRow { business_id: string; plan: PlanId; status: string; trial_ends_at: string }
export interface StoreRow extends Stamp { id: string; business_id: string; name: string; code: string; address: string | null; phone: string | null; archived: boolean }
export interface StaffRow extends Stamp { id: string; business_id: string; store_id: string; user_id: string | null; staff_code: string; full_name: string; email: string; phone: string | null; role: StaffRole; account_status: StaffAccountStatus; monthly_salary: N; commission_rate: N; transport_allowance: N; start_date: string | null; permissions: string[] | null; all_stores: boolean }
export interface ProfileRow { id: string; full_name: string; email: string | null; dial_code: string | null; phone: string | null; created_at: string }
export interface CustomerRow extends Stamp { id: string; business_id: string; code: string; name: string; phone: string | null; email: string | null; address: string | null; tag: string | null; notes: string | null; is_walk_in: boolean; archived: boolean; total_spend?: N; visits?: number; last_visit?: string | null; balance_owed?: N }
export interface PartnerRow extends Stamp { id: string; business_id: string; name: string; kind: PartnerKind; contact_name: string | null; phone: string | null; email: string | null; address: string | null; notes: string | null; archived: boolean }
export interface VariantRow { id: string; product_id: string; name: string; options: Record<string, string> | null; sku: string | null; stock: number; cost_price: N | null; selling_price: N | null; position: number }
export interface ProductRow extends Stamp { id: string; business_id: string; store_id: string; name: string; type: ProductType; sku: string | null; category: string | null; description: string | null; image_path: string | null; cost_price: N; selling_price: N; quantity: number; reorder_level: number; status: ProductStatus; product_variants?: VariantRow[]; variants?: VariantRow[] }
export interface PromotionRow extends Stamp { id: string; business_id: string; name: string; code: string | null; type: PromotionType; value: N; starts_at: string | null; ends_at: string | null; active: boolean; archived: boolean }
export interface TaxRateRow extends Stamp { id: string; business_id: string; store_id: string; name: string; rate: N; inclusive: boolean; active: boolean; archived: boolean }
export interface SaleItemRow { id: string; product_id: string; variant_id: string | null; name: string; variant_name: string | null; type: ProductType; quantity: number; unit_price: N; unit_cost: N; line_total: N; position: number }
export interface SalePaymentRow { id: string; method: Exclude<PaymentMethod, 'credit'>; amount: N; paid_at: string; reference: string | null }
export interface SaleTaxLineRow { tax_rate_id: string | null; name: string; rate: N; amount: N }
export interface SaleRow extends Stamp {
  id: string; business_id: string; store_id: string; receipt_no: string; customer_id: string; customer_name: string; subtotal: N
  discount_type: 'amount' | 'percent' | null; discount_value: N | null; discount_amount: N; promotion_id: string | null; tax_amount: N; total: N
  cost_total: N; amount_paid: N; balance: N; payment_status: PaymentStatus; status: SaleStatus; billed_by_id: string | null; billed_by_name: string; note: string | null
  sale_items?: SaleItemRow[]; sale_payments?: SalePaymentRow[]; sale_tax_lines?: SaleTaxLineRow[]
  items?: SaleItemRow[]; payments?: SalePaymentRow[]; tax_lines?: SaleTaxLineRow[]
}
export interface ExpenseCategoryRow { id: string; business_id: string; name: string; built_in: boolean; created_at: string }
export interface ExpenseRow extends Stamp { id: string; business_id: string; store_id: string; description: string; category_id: string; amount: N; payment_method: PaymentMethod; expense_date: string; receipt_name: string | null; receipt_path: string | null; note: string | null; created_by_id: string | null; expense_categories?: { name: string } | null }
export interface PayslipRow { id: string; business_id: string; staff_id: string; period_start: string; period_end: string; base_salary: N; commission: N; transport_allowance: N; deductions: N; net_pay: N; status: PayslipStatus; paid_at: string | null; created_at: string }
export interface AttendanceRow { id: string; business_id: string; store_id: string; staff_id: string; work_date: string; clock_in: string | null; clock_out: string | null; status: AttendanceStatus; hours_worked: N; created_at: string }
export interface ActivityRow { id: string; business_id: string; user_id: string | null; user_name: string; user_email: string; action: ActivityAction; status: ActivityStatus; resource_type: string; resource_id: string | null; summary: string | null; details: Record<string, string | number | boolean | null> | null; created_at: string }
export interface ToolLineRow { id: string; product_id: string | null; variant_id: string | null; name: string; quantity: number; unit_price: N; position: number }
export interface ToolRecordRow extends Stamp { id: string; business_id: string; store_id: string; kind: ToolRecordKind; number: string; partner_id: string | null; customer_id: string | null; dest_store_id: string | null; party_name: string; total: N; status: ToolRecordStatus; record_date: string; note: string | null; created_by_id: string | null; tool_record_lines?: ToolLineRow[]; lines?: ToolLineRow[] }
export interface SaleDraftRow { id: string; name: string; lines: { productId: string; variantId?: string; quantity: number }[]; discount: { type: 'amount' | 'percent'; value: number } | null; total: N; created_at: string }
export interface RegisterShiftRow { id: string; opened_by_name: string; opened_at: string; opening_cash: N; closed_by_name: string | null; closed_at: string | null; closing_cash: N | null; expected_cash: N | null; variance: N | null }
