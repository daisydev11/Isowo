import type { ComponentType } from 'react'
import { useParams } from 'react-router-dom'
import { ComingSoon } from '@/components/shared'
import { useUnlockState } from '@/hooks/queries'
import { TOOL_ICONS } from '@/navigation/nav'
import BalanceSheetTool from './tools/BalanceSheetTool'
import BookingsTool from './tools/BookingsTool'
import CreditSalesTool from './tools/CreditSalesTool'
import LeaderboardTool from './tools/LeaderboardTool'
import PaymentAccountsTool from './tools/PaymentAccountsTool'
import PayrollTool from './tools/PayrollTool'
import ProfitLossTool from './tools/ProfitLossTool'
import PurchaseOrdersTool from './tools/PurchaseOrdersTool'
import QuotesTool from './tools/QuotesTool'
import StaffPerformanceTool from './tools/StaffPerformanceTool'
import StockTransfersTool from './tools/StockTransfersTool'
import VendorsTool from './tools/VendorsTool'

/** Ids match onboarding.service and TOOL_ICONS. */
const TOOLS: Record<string, ComponentType> = {
  vendors: VendorsTool,
  'purchase-orders': PurchaseOrdersTool,
  quotes: QuotesTool,
  bookings: BookingsTool,
  'credit-sales': CreditSalesTool,
  'profit-loss': ProfitLossTool,
  'balance-sheet': BalanceSheetTool,
  'payment-accounts': PaymentAccountsTool,
  payroll: PayrollTool,
  leaderboard: LeaderboardTool,
  'staff-performance': StaffPerformanceTool,
  'stock-transfers': StockTransfersTool,
}

/** One route for the twelve tools that join the menu from "Unlock more": picks the screen by its id. */
export default function ToolPage() {
  const { toolId = '' } = useParams()
  const Tool = TOOLS[toolId]
  // The key gives each tool fresh state when the user moves from one to another.
  if (Tool) return <Tool key={toolId} />
  return <UnknownTool toolId={toolId} />
}

function UnknownTool({ toolId }: { toolId: string }) {
  const { data } = useUnlockState()
  const tool = data?.groups.flatMap((group) => group.tools).find((t) => t.id === toolId)
  return <ComingSoon title={tool?.name ?? 'Tool not found'} subtitle="This tool does not have a screen yet." icon={TOOL_ICONS[toolId]} />
}
