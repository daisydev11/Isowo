/**
 * Query keys, one family per entity. The first element names the entity, so
 * `client.invalidateQueries({ queryKey: ['customers'] })` refreshes every
 * customer query at once.
 */
type Params = Record<string, unknown> | undefined

export const queryKeys = {
  session: ['session'] as const,
  business: ['business'] as const,
  stores: (params?: Params) => ['stores', params ?? {}] as const,
  staff: { all: ['staff'] as const, list: (params?: Params) => ['staff', 'list', params ?? {}] as const, detail: (id: string) => ['staff', 'detail', id] as const, summary: ['staff', 'summary'] as const },
  customers: { all: ['customers'] as const, list: (params?: Params) => ['customers', 'list', params ?? {}] as const, detail: (id: string) => ['customers', 'detail', id] as const, summary: ['customers', 'summary'] as const },
  partners: { all: ['partners'] as const, list: (params?: Params) => ['partners', 'list', params ?? {}] as const, detail: (id: string) => ['partners', 'detail', id] as const },
  products: { all: ['products'] as const, list: (params?: Params) => ['products', 'list', params ?? {}] as const, detail: (id: string) => ['products', 'detail', id] as const, summary: ['products', 'summary'] as const, categories: ['products', 'categories'] as const },
  drafts: ['sales', 'drafts'] as const,
  shifts: ['sales', 'shifts'] as const,
  notifications: ['settings', 'notifications'] as const,
  sales: { all: ['sales'] as const, list: (params?: Params) => ['sales', 'list', params ?? {}] as const, detail: (id: string) => ['sales', 'detail', id] as const, summary: (params?: Params) => ['sales', 'summary', params ?? {}] as const },
  promotions: { all: ['promotions'] as const, list: (params?: Params) => ['promotions', 'list', params ?? {}] as const },
  expenses: { all: ['expenses'] as const, list: (params?: Params) => ['expenses', 'list', params ?? {}] as const, summary: (params?: Params) => ['expenses', 'summary', params ?? {}] as const, categories: ['expenses', 'categories'] as const },
  taxes: { all: ['taxes'] as const, list: (params?: Params) => ['taxes', 'list', params ?? {}] as const, collected: (params?: Params) => ['taxes', 'collected', params ?? {}] as const },
  payroll: { all: ['payroll'] as const, mine: (params?: Params) => ['payroll', 'mine', params ?? {}] as const, summary: ['payroll', 'summary'] as const, list: (params?: Params) => ['payroll', 'list', params ?? {}] as const },
  attendance: { all: ['attendance'] as const, mine: ['attendance', 'mine'] as const, summary: ['attendance', 'summary'] as const, list: (params?: Params) => ['attendance', 'list', params ?? {}] as const },
  activity: { all: ['activity'] as const, list: (params?: Params) => ['activity', 'list', params ?? {}] as const, summary: ['activity', 'summary'] as const },
  settings: { all: ['settings'] as const, business: ['settings', 'business'] as const, store: ['settings', 'store'] as const, sample: ['settings', 'sample'] as const },
  dashboard: { all: ['dashboard'] as const, summary: (params?: Params) => ['dashboard', 'summary', params ?? {}] as const, personal: ['dashboard', 'personal'] as const },
  onboarding: { all: ['onboarding'] as const, checklist: ['onboarding', 'checklist'] as const, unlocks: ['onboarding', 'unlocks'] as const },
}
