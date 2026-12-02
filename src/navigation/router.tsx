import { createBrowserRouter, createMemoryRouter, Navigate, type RouteObject } from 'react-router-dom'
import { RequireAuth } from '@/layouts/AppLayout'
import ActivityLogPage from '@/pages/app/ActivityLogPage'
import CustomersPage from '@/pages/app/CustomersPage'
import DashboardPage from '@/pages/app/DashboardPage'
import ExpensesPage from '@/pages/app/ExpensesPage'
import HelpPage from '@/pages/app/HelpPage'
import InventoryPage from '@/pages/app/InventoryPage'
import MyAttendancePage from '@/pages/app/MyAttendancePage'
import MyPayrollPage from '@/pages/app/MyPayrollPage'
import NewSalePage from '@/pages/app/NewSalePage'
import PartnersPage from '@/pages/app/PartnersPage'
import PromotionsPage from '@/pages/app/PromotionsPage'
import AttendanceSettingsPage from '@/pages/app/settings/AttendanceSettingsPage'
import BillingSettingsPage from '@/pages/app/settings/BillingSettingsPage'
import BulkOperationsSettingsPage from '@/pages/app/settings/BulkOperationsSettingsPage'
import BusinessProfileSettingsPage from '@/pages/app/settings/BusinessProfileSettingsPage'
import CapitalAssetsSettingsPage from '@/pages/app/settings/CapitalAssetsSettingsPage'
import CreditRemindersSettingsPage from '@/pages/app/settings/CreditRemindersSettingsPage'
import FocusSettingsPage from '@/pages/app/settings/FocusSettingsPage'
import PaymentsSettingsPage from '@/pages/app/settings/PaymentsSettingsPage'
import RolesSettingsPage from '@/pages/app/settings/RolesSettingsPage'
import ShopSettingsPage from '@/pages/app/settings/ShopSettingsPage'
import StaffProfilesSettingsPage from '@/pages/app/settings/StaffProfilesSettingsPage'
import StoreDetailsSettingsPage from '@/pages/app/settings/StoreDetailsSettingsPage'
import StoresSettingsPage from '@/pages/app/settings/StoresSettingsPage'
import SettingsPage from '@/pages/app/SettingsPage'
import SettingsSectionPage from '@/pages/app/SettingsSectionPage'
import StaffPage from '@/pages/app/StaffPage'
import TaxesPage from '@/pages/app/TaxesPage'
import ToolPage from '@/pages/app/ToolPage'
import TransactionsPage from '@/pages/app/TransactionsPage'
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage'
import JoinBusinessPage from '@/pages/auth/JoinBusinessPage'
import LoginPage from '@/pages/auth/LoginPage'
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage'
import SignUpPage from '@/pages/auth/SignUpPage'
import VerifyEmailPage from '@/pages/auth/VerifyEmailPage'
import LegalPage from '@/pages/legal/LegalPage'
import NotFoundPage from '@/pages/NotFoundPage'
import HomePage from '@/pages/website/HomePage'

/**
 * Every route points at its own page file. To build a page, edit that file;
 * the router does not need to change.
 */
const routes: RouteObject[] = [
  { path: '/', element: <HomePage /> },
  { path: '/auth/signup', element: <SignUpPage /> },
  { path: '/auth/login', element: <LoginPage /> },
  { path: '/auth/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/auth/verify', element: <VerifyEmailPage /> },
  { path: '/auth/reset-password', element: <ResetPasswordPage /> },
  { path: '/auth/join', element: <JoinBusinessPage /> },
  { path: '/legal/terms', element: <LegalPage document="terms" /> },
  { path: '/legal/privacy', element: <LegalPage document="privacy" /> },
  { path: '/legal/data-usage', element: <LegalPage document="data-usage" /> },
  {
    path: '/app',
    element: <RequireAuth />,
    children: [
      { index: true, element: <Navigate to="/app/dashboard" replace /> },
      { path: 'dashboard', element: <DashboardPage /> },
      { path: 'customers', element: <CustomersPage /> },
      { path: 'staff', element: <StaffPage /> },
      { path: 'partners', element: <PartnersPage /> },
      { path: 'inventory', element: <InventoryPage /> },
      { path: 'new-sale', element: <NewSalePage /> },
      { path: 'transactions', element: <TransactionsPage /> },
      { path: 'promotions', element: <PromotionsPage /> },
      { path: 'expenses', element: <ExpensesPage /> },
      { path: 'taxes', element: <TaxesPage /> },
      { path: 'my-payroll', element: <MyPayrollPage /> },
      { path: 'my-attendance', element: <MyAttendancePage /> },
      { path: 'settings-overview', element: <SettingsSectionPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'settings/business-profile', element: <BusinessProfileSettingsPage /> },
      { path: 'settings/focus', element: <FocusSettingsPage /> },
      { path: 'settings/stores', element: <StoresSettingsPage /> },
      { path: 'settings/roles', element: <RolesSettingsPage /> },
      { path: 'settings/staff-profiles', element: <StaffProfilesSettingsPage /> },
      { path: 'settings/billing', element: <BillingSettingsPage /> },
      { path: 'settings/shop', element: <ShopSettingsPage /> },
      { path: 'settings/store-details', element: <StoreDetailsSettingsPage /> },
      { path: 'settings/attendance', element: <AttendanceSettingsPage /> },
      { path: 'settings/credit-reminders', element: <CreditRemindersSettingsPage /> },
      { path: 'settings/payments', element: <PaymentsSettingsPage /> },
      { path: 'settings/capital-assets', element: <CapitalAssetsSettingsPage /> },
      { path: 'settings/bulk-operations', element: <BulkOperationsSettingsPage /> },
      { path: 'activity-log', element: <ActivityLogPage /> },
      { path: 'help', element: <HelpPage /> },
      { path: 'tools/:toolId', element: <ToolPage /> },
      { path: '*', element: <NotFoundPage inApp /> },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]

/** The preview build has no real URLs, so it keeps its location in memory. */
export const router = import.meta.env.VITE_ROUTER === 'memory' ? createMemoryRouter(routes, { initialEntries: ['/'] }) : createBrowserRouter(routes)
