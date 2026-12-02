/** Checks the request body and turns it into the three arguments of public.prepare_email. */
import { EMAIL_KINDS, type EmailKind, type EmailRequest } from './types.ts'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export class RequestError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message)
    this.name = 'RequestError'
  }
}

export interface GateArguments { p_kind: EmailKind; p_business_id: string | null; p_reference_id: string | null }

function id(body: Record<string, unknown>, key: string): string {
  const value = body[key]
  if (typeof value !== 'string' || !UUID.test(value)) throw new RequestError(400, 'invalid', `"${key}" must be an id.`)
  return value
}

export function parseRequest(input: unknown): EmailRequest {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new RequestError(400, 'invalid', 'Send a JSON object.')
  const body = input as Record<string, unknown>
  const kind = body.kind
  if (typeof kind !== 'string' || !EMAIL_KINDS.includes(kind as EmailKind)) throw new RequestError(400, 'invalid', 'Unknown kind of email.')
  switch (kind as EmailKind) {
    case 'password_changed': return { kind: 'password_changed' }
    case 'welcome': return { kind: 'welcome', businessId: id(body, 'businessId') }
    case 'trial_ending': return { kind: 'trial_ending', businessId: id(body, 'businessId') }
    case 'staff_invite': return { kind: 'staff_invite', businessId: id(body, 'businessId'), staffId: id(body, 'staffId') }
    case 'payslip_ready': return { kind: 'payslip_ready', businessId: id(body, 'businessId'), payslipId: id(body, 'payslipId') }
    case 'low_stock_digest': return { kind: 'low_stock_digest', businessId: id(body, 'businessId'), storeId: id(body, 'storeId') }
    case 'receipt': return { kind: 'receipt', businessId: id(body, 'businessId'), saleId: id(body, 'saleId') }
  }
}

export function gateArguments(request: EmailRequest): GateArguments {
  switch (request.kind) {
    case 'password_changed': return { p_kind: request.kind, p_business_id: null, p_reference_id: null }
    case 'welcome':
    case 'trial_ending': return { p_kind: request.kind, p_business_id: request.businessId, p_reference_id: null }
    case 'staff_invite': return { p_kind: request.kind, p_business_id: request.businessId, p_reference_id: request.staffId }
    case 'payslip_ready': return { p_kind: request.kind, p_business_id: request.businessId, p_reference_id: request.payslipId }
    case 'low_stock_digest': return { p_kind: request.kind, p_business_id: request.businessId, p_reference_id: request.storeId }
    case 'receipt': return { p_kind: request.kind, p_business_id: request.businessId, p_reference_id: request.saleId }
  }
}

/** Maps the database's error codes (in `details`) to HTTP statuses. */
export function statusForCode(code: string): number {
  return ({ unauthenticated: 401, forbidden: 403, not_found: 404, conflict: 409, invalid: 400 } as Record<string, number>)[code] ?? 500
}
