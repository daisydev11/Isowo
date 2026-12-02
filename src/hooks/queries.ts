/** Read hooks, one per service read. Pages should use these rather than calling services directly. */
import { useQuery } from '@tanstack/react-query'
import * as api from '@/services'
import type { DateRange, ID, PeriodKey } from '@/types'
import { queryKeys as qk } from './queryKeys'

export const useBusiness = () => useQuery({ queryKey: qk.business, queryFn: api.getBusiness })
export const useStores = (params: Parameters<typeof api.listStores>[0] = {}) => useQuery({ queryKey: qk.stores(params), queryFn: () => api.listStores(params) })

export const useStaffList = (params: Parameters<typeof api.listStaff>[0] = {}) => useQuery({ queryKey: qk.staff.list(params), queryFn: () => api.listStaff(params) })
export const useStaffMember = (id: ID | undefined) => useQuery({ queryKey: qk.staff.detail(id ?? ''), queryFn: () => api.getStaff(id as ID), enabled: Boolean(id) })
export const useStaffSummary = () => useQuery({ queryKey: qk.staff.summary, queryFn: api.getStaffSummary })

export const useCustomers = (params: Parameters<typeof api.listCustomers>[0] = {}) => useQuery({ queryKey: qk.customers.list(params), queryFn: () => api.listCustomers(params) })
export const useCustomer = (id: ID | undefined) => useQuery({ queryKey: qk.customers.detail(id ?? ''), queryFn: () => api.getCustomer(id as ID), enabled: Boolean(id) })
export const useCustomersSummary = () => useQuery({ queryKey: qk.customers.summary, queryFn: api.getCustomersSummary })

export const usePartners = (params: Parameters<typeof api.listPartners>[0] = {}) => useQuery({ queryKey: qk.partners.list(params), queryFn: () => api.listPartners(params) })
export const usePartner = (id: ID | undefined) => useQuery({ queryKey: qk.partners.detail(id ?? ''), queryFn: () => api.getPartner(id as ID), enabled: Boolean(id) })

export const useProducts = (params: Parameters<typeof api.listProducts>[0] = {}) => useQuery({ queryKey: qk.products.list(params), queryFn: () => api.listProducts(params) })
export const useProduct = (id: ID | undefined) => useQuery({ queryKey: qk.products.detail(id ?? ''), queryFn: () => api.getProduct(id as ID), enabled: Boolean(id) })
export const useInventorySummary = () => useQuery({ queryKey: qk.products.summary, queryFn: api.getInventorySummary })
export const useProductCategories = () => useQuery({ queryKey: qk.products.categories, queryFn: api.listCategories })

export const useSales = (params: api.SalesQuery = {}) => useQuery({ queryKey: qk.sales.list({ ...params }), queryFn: () => api.listSales(params) })
export const useSale = (id: ID | undefined) => useQuery({ queryKey: qk.sales.detail(id ?? ''), queryFn: () => api.getSale(id as ID), enabled: Boolean(id) })
export const useTransactionsSummary = (params: api.SalesQuery = {}) => useQuery({ queryKey: qk.sales.summary({ ...params }), queryFn: () => api.getTransactionsSummary(params) })

export const usePromotions = (params: Parameters<typeof api.listPromotions>[0] = {}) => useQuery({ queryKey: qk.promotions.list(params), queryFn: () => api.listPromotions(params) })

export const useExpenses = (params: api.ExpensesQuery = {}) => useQuery({ queryKey: qk.expenses.list({ ...params }), queryFn: () => api.listExpenses(params) })
export const useExpensesSummary = (params: api.ExpensesQuery = {}) => useQuery({ queryKey: qk.expenses.summary({ ...params }), queryFn: () => api.getExpensesSummary(params) })
export const useExpenseCategories = () => useQuery({ queryKey: qk.expenses.categories, queryFn: api.listExpenseCategories })

export const useTaxRates = (params: Parameters<typeof api.listTaxRates>[0] = {}) => useQuery({ queryKey: qk.taxes.list(params), queryFn: () => api.listTaxRates(params) })
export const useTaxCollected = (range?: DateRange) => useQuery({ queryKey: qk.taxes.collected(range ? { ...range } : undefined), queryFn: () => api.getTaxCollected(range) })

export const useMyPayslips = (params: { year?: number } = {}) => useQuery({ queryKey: qk.payroll.mine(params), queryFn: () => api.listMyPayslips(params) })
export const useMyPayrollSummary = () => useQuery({ queryKey: qk.payroll.summary, queryFn: api.getMyPayrollSummary })
export const usePayslips = (params: { staffId?: ID } = {}) => useQuery({ queryKey: qk.payroll.list(params), queryFn: () => api.listPayslips(params) })

export const useMyAttendance = () => useQuery({ queryKey: qk.attendance.mine, queryFn: api.listMyAttendance })
export const useMyAttendanceSummary = () => useQuery({ queryKey: qk.attendance.summary, queryFn: api.getMyAttendanceSummary })
export const useAttendance = (params: Parameters<typeof api.listAttendance>[0] = {}) => useQuery({ queryKey: qk.attendance.list(params), queryFn: () => api.listAttendance(params) })

export const useActivity = (params: api.ActivityQuery = {}) => useQuery({ queryKey: qk.activity.list({ ...params }), queryFn: () => api.listActivity(params) })
export const useActivitySummary = () => useQuery({ queryKey: qk.activity.summary, queryFn: api.getActivitySummary })

export const useSettings = () => useQuery({ queryKey: qk.settings.business, queryFn: api.getSettings })
export const useStoreSettings = () => useQuery({ queryKey: qk.settings.store, queryFn: api.getStoreSettings })
export const useHasSampleData = () => useQuery({ queryKey: qk.settings.sample, queryFn: api.hasSampleData })

export const useDashboardSummary = (period: PeriodKey, custom?: DateRange) =>
  useQuery({ queryKey: qk.dashboard.summary({ period, ...(custom ?? {}) }), queryFn: () => api.getDashboardSummary(period, custom), placeholderData: (previous) => previous })
export const usePersonalSummary = () => useQuery({ queryKey: qk.dashboard.personal, queryFn: api.getPersonalSummary })

export const useChecklist = () => useQuery({ queryKey: qk.onboarding.checklist, queryFn: api.getChecklistProgress })
export const useUnlockState = () => useQuery({ queryKey: qk.onboarding.unlocks, queryFn: api.getUnlockState })

export const useSaleDrafts = () => useQuery({ queryKey: qk.drafts, queryFn: api.listSaleDrafts })
export const useRegisterShifts = () => useQuery({ queryKey: qk.shifts, queryFn: api.listRegisterShifts })
export const useNotificationPreferences = () => useQuery({ queryKey: qk.notifications, queryFn: api.getNotificationPreferences })
