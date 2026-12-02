/**
 * Who is signed in and which business and store they are working in.
 * The database has no "current business": every call names it, so the
 * services read it from here and pass it on.
 */
import type { ID, SessionContext } from '@/types'
import { readJson, removeStorage, writeJson } from '@/utils/storage'
import { ServiceError } from '../errors'

export interface RemoteContext {
  userId: ID
  email: string
  userName: string
  businessId: ID
  storeId: ID
  /** The caller's staff record in this business. */
  staffId: ID | null
  role: string | null
}

const SELECTION_KEY = 'isowo.selection'

let current: RemoteContext | null = null
let loader: (() => Promise<SessionContext | null>) | null = null

/** auth.service registers how to rebuild the context, so this file does not import it. */
export function setContextLoader(fn: () => Promise<SessionContext | null>): void { loader = fn }

export function setContext(context: RemoteContext | null): void {
  current = context
  if (context) writeJson(SELECTION_KEY, { businessId: context.businessId, storeId: context.storeId })
}

export function clearContext(): void { current = null }
export function peekContext(): RemoteContext | null { return current }

export function getSelection(): { businessId?: ID; storeId?: ID } {
  return readJson<{ businessId?: ID; storeId?: ID }>(SELECTION_KEY, {})
}
export function setSelection(selection: { businessId?: ID; storeId?: ID }): void { writeJson(SELECTION_KEY, selection) }
export function forgetSelection(): void { removeStorage(SELECTION_KEY) }

/** Every signed-in service call starts here. */
export async function ctx(): Promise<RemoteContext> {
  if (!current && loader) await loader()
  if (!current) throw new ServiceError('You are signed out. Log in to continue.', 'unauthenticated')
  return current
}
