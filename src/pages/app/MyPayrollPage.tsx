import { Bus, TrendingUp, Wallet } from 'lucide-react'
import { ErrorState, MoneyText, PageHeader, StatCard, StatGrid } from '@/components/shared'
import { PaymentHistoryCard } from '@/components/payroll/PaymentHistoryCard'
import { downloadPayslip, periodLabel } from '@/components/payroll/payslipFile'
import { Card } from '@/components/ui/card'
import { useMyPayrollSummary } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useSession } from '@/hooks/useAuth'
import { recordActivity } from '@/services'
import type { Payslip } from '@/types'

export default function MyPayrollPage() {
  const { user, business } = useSession()
  const summary = useMyPayrollSummary()

  const download = useAppMutation(
    async (payslip: Payslip) => {
      downloadPayslip(payslip, user.fullName, business.name)
      await recordActivity({ action: 'EXPORT', resourceType: 'Payslip', resourceId: payslip.id, summary: `Downloaded payslip for ${periodLabel(payslip)}` })
    },
    { success: (_, payslip) => ({ title: 'Payslip downloaded', detail: `${periodLabel(payslip)} is saved to your device.` }), errorTitle: 'Payslip not downloaded' },
  )

  return (
    <div className="space-y-6">
      <PageHeader title="My Payroll" subtitle="What you earn, what comes off, and how each figure is worked out" />
      {summary.error ? (
        <Card><ErrorState onRetry={() => void summary.refetch()} /></Card>
      ) : (
        <StatGrid columns={3}>
          <StatCard
            variant="solid"
            label="Est. Take-Home Pay"
            icon={Wallet}
            loading={summary.isLoading}
            value={<MoneyText value={summary.data?.estimatedTakeHome ?? 0} />}
            caption={`Current period: ${summary.data?.periodLabel ?? '…'}`}
          />
          <StatCard label="Commission Earned" icon={TrendingUp} loading={summary.isLoading} value={<MoneyText value={summary.data?.commissionEarned ?? 0} />} caption="On sales you billed this month" />
          <StatCard
            label="Transport Allowance"
            icon={Bus}
            loading={summary.isLoading}
            value={<MoneyText value={summary.data?.transportAllowance ?? 0} />}
            caption="Your fixed monthly amount"
          />
        </StatGrid>
      )}
      <PaymentHistoryCard onDownload={(payslip) => download.mutate(payslip)} />
    </div>
  )
}
