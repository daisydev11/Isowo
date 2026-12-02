import type { ID, ISODate, PaymentMethod } from './common'
import type { ProductType } from './catalogue'

export interface SaleItem {
  id: ID
  productId: ID
  variantId?: ID
  name: string
  variantName?: string
  type: ProductType
  quantity: number
  unitPrice: number
  unitCost: number
  lineTotal: number
}

export interface Payment {
  id: ID
  method: PaymentMethod
  amount: number
  paidAt: ISODate
  reference?: string
}

export type DiscountType = 'amount' | 'percent'

export interface Discount {
  type: DiscountType
  value: number
}

export type PaymentStatus = 'paid' | 'partial' | 'unpaid'
export type SaleStatus = 'completed' | 'voided' | 'returned'

export interface TaxLine {
  taxRateId: ID
  name: string
  rate: number
  amount: number
}

export interface Sale {
  id: ID
  businessId: ID
  storeId: ID
  /** e.g. RCP-000123 */
  receiptNo: string
  customerId: ID
  customerName: string
  items: SaleItem[]
  subtotal: number
  discount: Discount | null
  discountAmount: number
  promotionId?: ID
  taxLines: TaxLine[]
  taxAmount: number
  total: number
  /** Cost of goods, for gross profit. */
  costTotal: number
  amountPaid: number
  balance: number
  paymentStatus: PaymentStatus
  payments: Payment[]
  status: SaleStatus
  billedById: ID
  billedByName: string
  note?: string
  createdAt: ISODate
  updatedAt: ISODate
}

export interface CartLineInput {
  productId: ID
  variantId?: ID
  quantity: number
  /** Leave out to use the catalogue price. */
  unitPrice?: number
}

export interface CompleteSaleInput {
  items: CartLineInput[]
  /** Defaults to the Walk-in Customer. */
  customerId?: ID
  discount?: Discount | null
  promotionId?: ID
  paymentMethod: PaymentMethod
  amountPaid: number
  note?: string
  /** Sample data only: back-date the sale. */
  createdAt?: ISODate
}

export interface SaleTotals {
  subtotal: number
  discountAmount: number
  taxLines: TaxLine[]
  taxAmount: number
  total: number
  costTotal: number
}

export interface TransactionsSummary {
  transactionValue: number
  grossValue: number
  returnsValue: number
  completedSales: number
  avgSaleNet: number
}

export type PromotionType = 'percent' | 'amount'

export interface Promotion {
  id: ID
  businessId: ID
  name: string
  code?: string
  type: PromotionType
  value: number
  startsAt?: ISODate
  endsAt?: ISODate
  active: boolean
  archived: boolean
  createdAt: ISODate
  updatedAt: ISODate
}

/** A cart parked for later (New Sale → Drafts). */
export interface SaleDraft {
  id: ID
  name: string
  lines: { productId: ID; variantId?: ID; quantity: number }[]
  discount: Discount | null
  /** Total when the draft was saved, for the list only. */
  total: number
  savedAt: ISODate
}

export type SaleDraftInput = Omit<SaleDraft, 'id' | 'savedAt'>

/** One cash-drawer shift, from opening float to closing count. */
export interface RegisterShift {
  id: ID
  openedAt: ISODate
  openedBy: string
  openingCash: number
  closedAt?: ISODate
  closedBy?: string
  closingCash?: number
  expectedCash?: number
  variance?: number
}
