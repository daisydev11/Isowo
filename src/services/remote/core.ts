/** Shared plumbing for the Supabase services: the client, error mapping and two small call helpers. */
import { getSupabase } from '@/lib/supabase'
import { ServiceError } from '../errors'

export const db = getSupabase

/** Codes the database puts in `details` (see supabase/README.md, "Errors"). */
const KNOWN_CODES = new Set(['forbidden', 'unauthenticated', 'not_found', 'invalid', 'conflict', 'insufficient_stock'])

interface ErrorLike { message?: string; details?: string | null; code?: string; status?: number; name?: string }

const UNIQUE_MESSAGES: [RegExp, string][] = [
  [/staff_members_business_id_email/, 'Someone on your team already uses that email.'],
  [/expense_categories_name/, 'That category already exists.'],
  [/custom_roles_name/, 'A role with that name already exists.'],
  [/product_variants_product_id_name/, 'Two options of this item have the same name.'],
  [/payslips_staff_id_period/, 'This person already has a payslip for that period.'],
  [/stores_business_id_code/, 'Another store already uses that code.'],
  [/register_shifts_one_open/, 'A shift is already open in this store.'],
]

/** Turns anything Supabase throws or returns into the app's ServiceError, with a line a person can act on. */
export function toServiceError(error: unknown, fallback = 'Something went wrong. Please try again.'): ServiceError {
  if (error instanceof ServiceError) return error
  const e = (error ?? {}) as ErrorLike
  const message = e.message ?? ''
  if (e.details && KNOWN_CODES.has(e.details)) return new ServiceError(message || fallback, e.details)
  if (e.name === 'TypeError' || /failed to fetch|networkerror|load failed|fetch failed/i.test(message)) {
    return new ServiceError('We could not reach the server. Check your connection and try again.', 'network')
  }
  switch (e.code) {
    case '42501': return new ServiceError('You do not have permission to do that.', 'forbidden')
    case '23503': return new ServiceError('This is still in use elsewhere, so it cannot be removed. Archive it instead.', 'conflict')
    case '23505': return new ServiceError(UNIQUE_MESSAGES.find(([pattern]) => pattern.test(`${message} ${e.details ?? ''}`))?.[1] ?? 'That already exists.', 'conflict')
    case '23514':
    case '23502':
    case '22P02': return new ServiceError('Some of those details are not valid. Check them and try again.', 'invalid')
    case 'PGRST116': return new ServiceError('We could not find that record. It may have been removed.', 'not_found')
    // The project has no Isowo tables or functions yet: the migrations have not been applied.
    case 'PGRST202':
    case 'PGRST205':
    case '42P01':
    case '42883': return new ServiceError('Isowo is not fully set up yet: the database has not been prepared. Ask the owner to apply the migrations.', 'not_configured')
    case 'PGRST301':
    case 'PGRST302': return new ServiceError('You are signed out. Log in to continue.', 'unauthenticated')
    // Raised on purpose by a trigger or function: the wording is written for people.
    case 'P0001': return new ServiceError(message || fallback, e.details ?? 'error')
  }
  if (e.status === 401) return new ServiceError('You are signed out. Log in to continue.', 'unauthenticated')
  return new ServiceError(fallback, 'error')
}

interface Result<T> { data: T | null; error: unknown }

/** Awaits a query, throws a ServiceError on failure and returns the rows. */
export async function run<T>(query: PromiseLike<Result<unknown>>, fallback?: string): Promise<T> {
  let result: Result<unknown>
  try {
    result = await query
  } catch (thrown) {
    throw toServiceError(thrown, fallback)
  }
  if (result.error) throw toServiceError(result.error, fallback)
  return result.data as T
}

/** Like `run`, for writes that must touch a row: no row back means it was not there or not yours. */
export async function runOne<T>(query: PromiseLike<Result<unknown>>, notFound: string): Promise<T> {
  const row = await run<T | null>(query)
  if (row === null || row === undefined) throw new ServiceError(notFound, 'not_found')
  return row
}

export function rpc<T>(name: string, args: Record<string, unknown> = {}, fallback?: string): Promise<T> {
  return run<T>(db().rpc(name, args), fallback)
}

/** Drops keys whose value is undefined, so a partial update only sends what changed. */
export function defined<T extends Record<string, unknown>>(row: T): Partial<T> {
  return Object.fromEntries(Object.entries(row).filter(([, value]) => value !== undefined)) as Partial<T>
}

/** '' and undefined both mean "no value" in the forms; the database stores null. */
export const orNull = <T>(value: T | undefined | ''): T | null => (value === undefined || value === '' ? null : (value as T))
/** For patches: undefined stays undefined (leave alone), '' becomes null (clear). */
export const patchValue = <T>(value: T | undefined | ''): T | null | undefined => (value === undefined ? undefined : value === '' ? null : (value as T))
export const opt = <T>(value: T | null | undefined): T | undefined => (value === null || value === undefined ? undefined : value)
