/**
 * One import point for pages and hooks: `import { listCustomers } from '@/services'`.
 *
 * Each function has two implementations with the same name and signature:
 *   ./local   keeps everything in this browser (demo and preview builds);
 *   ./remote  talks to Supabase.
 * The choice is made once, here, from the environment (see src/lib/supabase.ts).
 */
import { isSupabaseConfigured } from '@/lib/supabase'
import { localApi, type ServiceApi } from './local'
import { remoteApi } from './remote'

export { ServiceError } from './errors'
export { LOGIN_FAILED_MESSAGE } from './local/auth.service'
export type * from './local/activity.service'
export type * from './local/attendance.service'
export type * from './local/auth.service'
export type * from './local/business.service'
export type * from './local/customers.service'
export type * from './local/dashboard.service'
export type * from './local/expenses.service'
export type * from './local/onboarding.service'
export type * from './local/partners.service'
export type * from './local/payroll.service'
export type * from './local/products.service'
export type * from './local/promotions.service'
export type * from './local/register.service'
export type * from './local/sales.service'
export type * from './local/sampleData.service'
export type * from './local/settings.service'
export type * from './local/staff.service'
export type * from './local/taxes.service'
export type * from './local/tools.service'
export type * from './local/verification.service'

/** True when the app is connected to Supabase; false in the browser-only demo. */
export const isOnline = isSupabaseConfigured

/** What this mode can do, for screens that show or hide an option. */
export const capabilities = {
  /** Phone (SMS) log-in waits for an SMS provider. TODO(owner): choose one, then switch this on. */
  phoneLogin: !isSupabaseConfigured,
  /** Receipts and invitations by email need the server. */
  email: isSupabaseConfigured,
}

const api: ServiceApi = isSupabaseConfigured ? remoteApi : localApi

export const {
  acceptStaffInvite,
  addCapitalAsset,
  adjustStock,
  archiveCustomer,
  archivePartner,
  archiveProduct,
  archivePromotion,
  archiveStore,
  archiveTaxRate,
  changePassword,
  clockIn,
  clockOut,
  closeRegisterShift,
  completeOnboarding,
  completeSale,
  completeStockTransfer,
  createCustomer,
  createExpense,
  createExpenseCategory,
  createMyBusiness,
  createPartner,
  createPayslip,
  createProduct,
  createPromotion,
  createStaff,
  createStore,
  createTaxRate,
  createToolRecord,
  deactivateStaff,
  deleteCustomer,
  deleteExpense,
  deleteExpenseCategory,
  deletePartner,
  deleteProduct,
  deletePromotion,
  deleteSaleDraft,
  deleteStaff,
  deleteTaxRate,
  deleteToolRecord,
  emailReceipt,
  getAccountState,
  getActivityEntry,
  getActivitySummary,
  getBusiness,
  getChecklistProgress,
  getCustomer,
  getCustomersSummary,
  getDashboardSummary,
  getExpense,
  getExpensesSummary,
  getInventorySummary,
  getMyAttendanceSummary,
  getMyPayrollSummary,
  getNotificationPreferences,
  getPartner,
  getPasswordResetState,
  getPayslip,
  getPersonalSummary,
  getProduct,
  getPromotion,
  getSale,
  getSessionContext,
  getSettings,
  getStaff,
  getStaffSummary,
  getStore,
  getStoreSettings,
  getTaxCollected,
  getTaxRate,
  getTransactionsSummary,
  getUnlockState,
  getWalkInCustomer,
  hasSampleData,
  listActivity,
  listAttendance,
  listCategories,
  listCustomers,
  listExpenseCategories,
  listExpenses,
  listMyAttendance,
  listMyPayslips,
  listPartners,
  listPayslips,
  listProducts,
  listPromotions,
  listRegisterShifts,
  listSaleDrafts,
  listSales,
  listStaff,
  listStores,
  listTaxRates,
  listToolRecords,
  loadSampleData,
  login,
  logout,
  markPayslipPaid,
  onAuthEvent,
  openRegisterShift,
  previewSaleTotals,
  reactivateStaff,
  receivePurchaseOrder,
  recordActivity,
  recordPayment,
  removeCapitalAsset,
  requestPasswordReset,
  resendSignUpCode,
  resendStaffInvite,
  restoreCustomer,
  restorePartner,
  restoreProduct,
  restorePromotion,
  restoreStore,
  restoreTaxRate,
  returnSale,
  saveSaleDraft,
  setNewPassword,
  setToolRecordStatus,
  showEveryTool,
  signUp,
  startSignUp,
  switchBusiness,
  switchStore,
  updateBusiness,
  updateCustomer,
  updateExpense,
  updateExpenseCategory,
  updateNotificationPreferences,
  updatePartner,
  updateProduct,
  updatePromotion,
  updateSettings,
  updateStaff,
  updateStore,
  updateStoreSettings,
  updateTaxRate,
  updateToolRecord,
  verifyPasswordResetCode,
  verifySignUpCode,
  voidSale,
} = api
