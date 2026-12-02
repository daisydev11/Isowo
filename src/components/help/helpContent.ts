import { Banknote, Package, Rocket, Settings, ShoppingCart, UserCog, Users, Wallet, type LucideIcon } from 'lucide-react'
import { paths } from '@/navigation/paths'

export interface HelpArticle {
  id: string
  question: string
  answer: string
  /** Numbered steps shown under the answer. */
  steps?: string[]
  /** A page in the app where the reader can do what the article describes. */
  link?: { label: string; to: string }
}

export interface HelpArea {
  id: string
  label: string
  icon: LucideIcon
  articles: HelpArticle[]
}

export const HELP_AREAS: HelpArea[] = [
  {
    id: 'start', label: 'Getting started', icon: Rocket,
    articles: [
      { id: 'start-first', question: 'What should I do first?', answer: 'Follow the Get started list on the Dashboard. It walks you through the few things a new business needs before the first sale.', steps: ['Add the items you sell in Inventory.', 'Add a customer, or use the Walk-in Customer for people who buy and go.', 'Record a sale from New Sale.'], link: { label: 'Open the Dashboard', to: paths.dashboard } },
      { id: 'start-sample', question: 'Can I try the app with sample data?', answer: 'Yes. Settings has a "Load sample data" option that fills the account with items, customers, staff, a month of sales and some expenses, so every chart and table has something to show.', link: { label: 'Open Settings', to: paths.settings } },
      { id: 'start-unlock', question: 'Where are the tools I do not see in the menu?', answer: 'Isowo starts with the essentials and opens more tools as you use it. "Unlock more" in the sidebar lists each locked tool and what opens it. You can also choose to show every tool straight away.' },
      { id: 'start-stores', question: 'How do I switch between stores or businesses?', answer: 'Use the two switchers at the top of the screen. The first changes the business; the second changes the store. Lists, stock and tax rates follow the store you pick.' },
    ],
  },
  {
    id: 'sales', label: 'Sales', icon: ShoppingCart,
    articles: [
      { id: 'sales-record', question: 'How do I record a sale?', answer: 'Open New Sale, add items to the cart, pick the customer and take payment. The sale lowers stock, updates the Dashboard and appears in Transactions straight away.', steps: ['Search or tap the items the customer is buying.', 'Choose the customer, or leave it as Walk-in Customer.', 'Add a discount or promotion code if you are giving one.', 'Pick how they paid and complete the sale.'], link: { label: 'Start a sale', to: paths.newSale } },
      { id: 'sales-find', question: 'Where do I find a past sale or its receipt?', answer: 'Transactions lists every sale. Search by customer or receipt number, or narrow the list with Filters, then open the row to see the items, payment and receipt.', link: { label: 'Open Transactions', to: paths.transactions } },
      { id: 'sales-promo', question: 'How do discount codes work?', answer: 'Create a code under Promotions with a percentage or a fixed amount. Enter the code at checkout and the discount comes off the sale total before tax.', link: { label: 'Open Promotions', to: paths.promotions } },
    ],
  },
  {
    id: 'stock', label: 'Inventory', icon: Package,
    articles: [
      { id: 'stock-add', question: 'How do I add an item?', answer: 'In Inventory choose Add Item, then give it a name, selling price and the quantity you have. Add sizes or colours as variants if the item comes in more than one kind.', link: { label: 'Open Inventory', to: paths.inventory } },
      { id: 'stock-low', question: 'How do I know when stock is running low?', answer: 'Every item has a reorder level. When the quantity falls to that level the item counts as low stock, and it shows on the Low Stock Items card and in the Inventory list.' },
      { id: 'stock-bulk', question: 'Can I add many items at once?', answer: 'Yes. Bulk Operations on the Inventory page brings items in from a CSV file and exports your list the same way.' },
    ],
  },
  {
    id: 'customers', label: 'Customers', icon: Users,
    articles: [
      { id: 'customers-add', question: 'How do I add a customer?', answer: 'Open Customers and choose Add Customer. A name is enough; a phone number helps you find them quickly at checkout.', link: { label: 'Open Customers', to: paths.customers } },
      { id: 'customers-walkin', question: 'What is the Walk-in Customer?', answer: 'It stands in for anyone who buys without giving their details. It is there from the start, so a sale never has to wait for a name.' },
    ],
  },
  {
    id: 'staff', label: 'Staff', icon: UserCog,
    articles: [
      { id: 'staff-add', question: 'How do I add a staff member?', answer: 'Open Staff, choose Add Staff and enter their name, role and contact details. Each person gets a staff ID that starts with the store code.', link: { label: 'Open Staff', to: paths.staff } },
      { id: 'staff-roles', question: 'How do I control what each role can open?', answer: 'Settings has a Roles page. Tick the pages each role may open and save.', link: { label: 'Open role settings', to: paths.settingsPage.roles } },
      { id: 'staff-attendance', question: 'How does attendance work?', answer: 'Switch attendance on for the store in Settings and set the opening time. Staff then clock in and out from My Attendance, and a clock-in after the grace period is marked late.', link: { label: 'Open attendance settings', to: paths.settingsPage.attendance } },
    ],
  },
  {
    id: 'finance', label: 'Expenses and taxes', icon: Wallet,
    articles: [
      { id: 'finance-expense', question: 'How do I record an expense?', answer: 'Open Expenses and choose Add Expense. Enter what it was for, the category, the amount, how you paid and the date. You can attach a photo or PDF of the receipt.', link: { label: 'Open Expenses', to: paths.expenses } },
      { id: 'finance-dates', question: 'Why is my Expenses list empty?', answer: 'The list opens on today only. Tap the date chip to remove it, or open Filters and choose a wider range such as Last 30 days.' },
      { id: 'finance-categories', question: 'Can I change the expense categories?', answer: 'Yes. The Categories button on the Expenses page lets you add, rename and delete categories. A category that still has expenses cannot be deleted until those expenses are moved.' },
      { id: 'finance-tax', question: 'How do I charge VAT or another tax?', answer: 'Open Taxes and choose Add rate. Give it a name and a percentage, and say whether it is added at checkout or already inside your prices. Rates belong to one store, so add them in each store that charges tax.', link: { label: 'Open Taxes', to: paths.taxes } },
    ],
  },
  {
    id: 'pay', label: 'Payroll and attendance', icon: Banknote,
    articles: [
      { id: 'pay-figures', question: 'How is my estimated take-home pay worked out?', answer: 'It adds your monthly salary, the commission on sales you billed this month and your transport allowance. Deductions are applied when the payslip is prepared, so the final figure can be lower.', link: { label: 'Open My Payroll', to: paths.myPayroll } },
      { id: 'pay-slip', question: 'How do I get a payslip?', answer: 'Open My Payroll, pick the period in Payment History and use the download button on the row. Opening the row shows salary, allowances, deductions and net pay.' },
      { id: 'pay-clock', question: 'I forgot to clock out. What now?', answer: 'The shift stays open and its hours are not added to your monthly total. Tell your manager the time you finished so they have the right record.' },
    ],
  },
  {
    id: 'account', label: 'Settings and account', icon: Settings,
    articles: [
      { id: 'account-hide', question: 'How do I hide money figures when someone is watching?', answer: 'Use the Show/Hide button at the top of the Dashboard. It turns every amount on the Dashboard into dots until you switch it back.' },
      { id: 'account-log', question: 'Who changed something in my business?', answer: 'The Activity Log records every create, edit, delete, sign-in and sale with the person, the time and the result. Filter by user, action or date, and export the list as a CSV file.', link: { label: 'Open the Activity Log', to: paths.activityLog } },
      { id: 'account-theme', question: 'Is there a dark mode?', answer: 'Yes. The sun or moon button at the top right switches between light and dark.' },
    ],
  },
]

export const CONTACT_TOPICS = ['A question about how something works', 'Something is not working', 'Billing or my plan', 'An idea or request', 'Something else']
