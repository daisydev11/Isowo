/** Database rows to the app's types. File fields are filled in by the caller once URLs are signed. */
import type { ActivityLogEntry, AttendanceRecord, Customer, CustomerWithStats, Expense, ExpenseCategory, ExpenseWithCategory, Partner, Payslip, Product, ProductVariant, Promotion, RegisterShift, ResourceType, Sale, SaleDraft, StaffMember, Store, TaxRate, ToolRecord } from '@/types'
import { opt } from './core'
import type { ActivityRow, AttendanceRow, CustomerRow, ExpenseCategoryRow, ExpenseRow, N, PartnerRow, PayslipRow, ProductRow, PromotionRow, RegisterShiftRow, SaleDraftRow, SaleRow, StaffRow, StoreRow, TaxRateRow, ToolRecordRow, VariantRow } from './rows'

export const num = (value: N | null | undefined): number => Number(value ?? 0)
const optNum = (value: N | null | undefined): number | undefined => (value === null || value === undefined ? undefined : Number(value))

export const toStore = (r: StoreRow): Store => ({ id: r.id, businessId: r.business_id, name: r.name, code: r.code, address: opt(r.address), phone: opt(r.phone), archived: r.archived, createdAt: r.created_at, updatedAt: r.updated_at })

export const toStaff = (r: StaffRow): StaffMember => ({
  id: r.id, businessId: r.business_id, storeId: r.store_id, userId: opt(r.user_id), staffCode: r.staff_code, fullName: r.full_name, email: r.email, phone: opt(r.phone),
  role: r.role, accountStatus: r.account_status, monthlySalary: num(r.monthly_salary), commissionRate: num(r.commission_rate), transportAllowance: num(r.transport_allowance),
  startDate: opt(r.start_date), permissions: opt(r.permissions), createdAt: r.created_at, updatedAt: r.updated_at,
})

export const toCustomer = (r: CustomerRow): Customer => ({
  id: r.id, businessId: r.business_id, code: r.code, name: r.name, phone: opt(r.phone), email: opt(r.email), address: opt(r.address), tag: opt(r.tag), notes: opt(r.notes),
  isWalkIn: r.is_walk_in, archived: r.archived, createdAt: r.created_at, updatedAt: r.updated_at,
})
export const toCustomerWithStats = (r: CustomerRow): CustomerWithStats => ({ ...toCustomer(r), totalSpend: num(r.total_spend), visits: r.visits ?? 0, lastVisit: r.last_visit ?? null, balanceOwed: num(r.balance_owed) })

export const toPartner = (r: PartnerRow): Partner => ({
  id: r.id, businessId: r.business_id, name: r.name, kind: r.kind, contactName: opt(r.contact_name), phone: opt(r.phone), email: opt(r.email), address: opt(r.address),
  notes: opt(r.notes), archived: r.archived, createdAt: r.created_at, updatedAt: r.updated_at,
})

const toVariant = (v: VariantRow): ProductVariant => ({ id: v.id, name: v.name, options: v.options ?? {}, sku: opt(v.sku), stock: v.stock, costPrice: optNum(v.cost_price), sellingPrice: optNum(v.selling_price) })

export const toProduct = (r: ProductRow, imageUrl?: string): Product => ({
  id: r.id, businessId: r.business_id, storeId: r.store_id, name: r.name, type: r.type, sku: opt(r.sku), category: opt(r.category), description: opt(r.description), imageUrl,
  costPrice: num(r.cost_price), sellingPrice: num(r.selling_price), quantity: r.quantity, reorderLevel: r.reorder_level,
  variants: [...(r.product_variants ?? r.variants ?? [])].sort((a, b) => a.position - b.position).map(toVariant), status: r.status, createdAt: r.created_at, updatedAt: r.updated_at,
})

export const toPromotion = (r: PromotionRow): Promotion => ({
  id: r.id, businessId: r.business_id, name: r.name, code: opt(r.code), type: r.type, value: num(r.value), startsAt: opt(r.starts_at), endsAt: opt(r.ends_at),
  active: r.active, archived: r.archived, createdAt: r.created_at, updatedAt: r.updated_at,
})

export const toTaxRate = (r: TaxRateRow): TaxRate => ({ id: r.id, businessId: r.business_id, storeId: r.store_id, name: r.name, rate: num(r.rate), inclusive: r.inclusive, active: r.active, archived: r.archived, createdAt: r.created_at, updatedAt: r.updated_at })

/** Accepts both shapes: a table query with embedded rows, and the JSON the sale functions return. */
export function toSale(r: SaleRow): Sale {
  const items = [...(r.sale_items ?? r.items ?? [])].sort((a, b) => a.position - b.position)
  const payments = [...(r.sale_payments ?? r.payments ?? [])].sort((a, b) => a.paid_at.localeCompare(b.paid_at))
  return {
    id: r.id, businessId: r.business_id, storeId: r.store_id, receiptNo: r.receipt_no, customerId: r.customer_id, customerName: r.customer_name,
    items: items.map((i) => ({ id: i.id, productId: i.product_id, variantId: opt(i.variant_id), name: i.name, variantName: opt(i.variant_name), type: i.type, quantity: i.quantity, unitPrice: num(i.unit_price), unitCost: num(i.unit_cost), lineTotal: num(i.line_total) })),
    subtotal: num(r.subtotal), discount: r.discount_type ? { type: r.discount_type, value: num(r.discount_value) } : null, discountAmount: num(r.discount_amount), promotionId: opt(r.promotion_id),
    taxLines: (r.sale_tax_lines ?? r.tax_lines ?? []).map((t) => ({ taxRateId: t.tax_rate_id ?? t.name, name: t.name, rate: num(t.rate), amount: num(t.amount) })),
    taxAmount: num(r.tax_amount), total: num(r.total), costTotal: num(r.cost_total), amountPaid: num(r.amount_paid), balance: num(r.balance), paymentStatus: r.payment_status,
    payments: payments.map((p) => ({ id: p.id, method: p.method, amount: num(p.amount), paidAt: p.paid_at, reference: opt(p.reference) })),
    status: r.status, billedById: r.billed_by_id ?? '', billedByName: r.billed_by_name, note: opt(r.note), createdAt: r.created_at, updatedAt: r.updated_at,
  }
}

export const toExpenseCategory = (r: ExpenseCategoryRow): ExpenseCategory => ({ id: r.id, businessId: r.business_id, name: r.name, builtIn: r.built_in, createdAt: r.created_at })

export const toExpense = (r: ExpenseRow, receiptUrl?: string): Expense => ({
  id: r.id, businessId: r.business_id, storeId: r.store_id, description: r.description, categoryId: r.category_id, amount: num(r.amount), paymentMethod: r.payment_method,
  date: r.expense_date, receiptName: opt(r.receipt_name), receiptUrl, note: opt(r.note), createdById: r.created_by_id ?? '', createdAt: r.created_at, updatedAt: r.updated_at,
})
export const toExpenseWithCategory = (r: ExpenseRow, receiptUrl?: string): ExpenseWithCategory => ({ ...toExpense(r, receiptUrl), categoryName: r.expense_categories?.name ?? 'Uncategorised' })

export const toPayslip = (r: PayslipRow): Payslip => ({
  id: r.id, businessId: r.business_id, staffId: r.staff_id, periodStart: r.period_start, periodEnd: r.period_end, baseSalary: num(r.base_salary), commission: num(r.commission),
  transportAllowance: num(r.transport_allowance), deductions: num(r.deductions), netPay: num(r.net_pay), status: r.status, paidAt: opt(r.paid_at), createdAt: r.created_at,
})

export const toAttendance = (r: AttendanceRow): AttendanceRecord => ({ id: r.id, businessId: r.business_id, storeId: r.store_id, staffId: r.staff_id, date: r.work_date, clockIn: opt(r.clock_in), clockOut: opt(r.clock_out), status: r.status, hoursWorked: num(r.hours_worked), createdAt: r.created_at })

export const toActivity = (r: ActivityRow): ActivityLogEntry => ({
  id: r.id, businessId: r.business_id, userId: r.user_id ?? '', userName: r.user_name, userEmail: r.user_email, action: r.action, status: r.status,
  resourceType: r.resource_type as ResourceType, resourceId: opt(r.resource_id), summary: opt(r.summary), details: opt(r.details), createdAt: r.created_at,
})

export const toToolRecord = (r: ToolRecordRow): ToolRecord => ({
  id: r.id, businessId: r.business_id, storeId: r.store_id, kind: r.kind, number: r.number, partyId: opt(r.partner_id ?? r.customer_id ?? r.dest_store_id), partyName: r.party_name,
  lines: [...(r.tool_record_lines ?? r.lines ?? [])].sort((a, b) => a.position - b.position).map((l) => ({ id: l.id, productId: opt(l.product_id), variantId: opt(l.variant_id), name: l.name, quantity: l.quantity, unitPrice: num(l.unit_price) })),
  total: num(r.total), status: r.status, date: r.record_date, note: opt(r.note), createdById: r.created_by_id ?? '', createdAt: r.created_at, updatedAt: r.updated_at,
})

export const toSaleDraft = (r: SaleDraftRow): SaleDraft => ({ id: r.id, name: r.name, lines: r.lines ?? [], discount: r.discount, total: num(r.total), savedAt: r.created_at })

export const toRegisterShift = (r: RegisterShiftRow): RegisterShift => ({
  id: r.id, openedAt: r.opened_at, openedBy: r.opened_by_name, openingCash: num(r.opening_cash), closedAt: opt(r.closed_at), closedBy: opt(r.closed_by_name),
  closingCash: optNum(r.closing_cash), expectedCash: optNum(r.expected_cash), variance: optNum(r.variance),
})
