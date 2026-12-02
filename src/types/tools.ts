import type { ID, ISODate } from './common'

/** The four record-keeping tools behind "Unlock more" that share one store. */
export type ToolRecordKind = 'purchase-order' | 'quote' | 'booking' | 'stock-transfer'

export type ToolRecordStatus =
  | 'draft' | 'ordered' | 'received' | 'cancelled'
  | 'sent' | 'accepted' | 'declined'
  | 'booked' | 'completed' | 'no_show'
  | 'pending'

export interface ToolLine {
  id: ID
  productId?: ID
  variantId?: ID
  name: string
  quantity: number
  unitPrice: number
}

export interface ToolRecord {
  id: ID
  businessId: ID
  storeId: ID
  kind: ToolRecordKind
  /** e.g. PO-0001, QT-0001, BK-0001, TR-0001 */
  number: string
  /** Supplier, customer or destination store. */
  partyId?: ID
  partyName: string
  lines: ToolLine[]
  total: number
  status: ToolRecordStatus
  /** Expected delivery, valid-until, appointment time or transfer date. */
  date: ISODate
  note?: string
  createdById: ID
  createdAt: ISODate
  updatedAt: ISODate
}

export interface ToolRecordInput {
  kind: ToolRecordKind
  partyId?: ID
  partyName: string
  lines: Omit<ToolLine, 'id'>[]
  date: ISODate
  note?: string
  status?: ToolRecordStatus
}
