/**
 * The browser-stored sample database.
 *
 * Nothing outside `src/services` may import this file. Pages and hooks call the
 * async functions in `*.service.ts`; a backend developer replaces those function
 * bodies with API calls and deletes this file.
 */
import type {
  ActivityLogEntry, AttendanceRecord, Business, Customer, Expense, ExpenseCategory, Partner, Payslip,
  Product, Promotion, Sale, Settings, StaffMember, Store, TaxRate, ToolRecord, User,
} from '@/types'
import { readJson, writeJson } from '@/utils/storage'

export interface Database {
  version: 1
  users: User[]
  businesses: Business[]
  stores: Store[]
  staff: StaffMember[]
  customers: Customer[]
  products: Product[]
  partners: Partner[]
  sales: Sale[]
  promotions: Promotion[]
  expenses: Expense[]
  expenseCategories: ExpenseCategory[]
  taxRates: TaxRate[]
  payslips: Payslip[]
  attendance: AttendanceRecord[]
  activity: ActivityLogEntry[]
  settings: Settings[]
  /** Purchase orders, quotes, bookings and stock transfers. Optional so older saved databases still load. */
  toolRecords?: ToolRecord[]
  /** Running numbers for receipt numbers, customer codes and staff codes. */
  counters: Record<string, number>
}

const DB_KEY = 'isowo.db.v1'
/** Simulated network latency so loading states are visible. */
const LATENCY_MS = 140

function emptyDb(): Database {
  return {
    version: 1, users: [], businesses: [], stores: [], staff: [], customers: [], products: [], partners: [],
    sales: [], promotions: [], expenses: [], expenseCategories: [], taxRates: [], payslips: [], attendance: [],
    activity: [], settings: [], counters: {},
  }
}

let cache: Database | null = null

export function readDb(): Database {
  if (!cache) cache = { ...emptyDb(), ...readJson<Partial<Database>>(DB_KEY, {}) }
  return cache
}

/** Runs a mutation against the database and saves it. Returns whatever the mutation returns. */
export function writeDb<T>(mutate: (db: Database) => T): T {
  const db = readDb()
  const result = mutate(db)
  writeJson(DB_KEY, db)
  return result
}

export function nextCounter(db: Database, key: string): number {
  const next = (db.counters[key] ?? 0) + 1
  db.counters[key] = next
  return next
}

/** Resolves with a deep copy after a short delay, the way a network call would. */
export function respond<T>(value: T, ms = LATENCY_MS): Promise<T> {
  const copy = value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T)
  return new Promise((resolve) => setTimeout(() => resolve(copy), ms))
}

export class ServiceError extends Error {
  code: string
  constructor(message: string, code = 'error') {
    super(message)
    this.name = 'ServiceError'
    this.code = code
  }
}

export function nowIso(): string {
  return new Date().toISOString()
}
