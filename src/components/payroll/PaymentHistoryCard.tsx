import { CalendarDays, ChevronRight, CircleAlert, Download, History } from 'lucide-react'
import { useState } from 'react'
import { ErrorState, MoneyText } from '@/components/shared'
import { Card } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useMyPayslips } from '@/hooks/queries'
import type { Payslip } from '@/types'
import { PayslipDialog, PayslipStatus } from './PayslipDialog'
import { periodLabel } from './payslipFile'

type Period = 'this-year' | 'last-year' | 'all'

export function PaymentHistoryCard({ onDownload }: { onDownload: (payslip: Payslip) => void }) {
  const [period, setPeriod] = useState<Period>('this-year')
  const [open, setOpen] = useState<Payslip | null>(null)
  const thisYear = new Date().getFullYear()
  const year = period === 'this-year' ? thisYear : period === 'last-year' ? thisYear - 1 : undefined
  const payslips = useMyPayslips(year ? { year } : {})
  const rows = payslips.data ?? []

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="flex items-center gap-2.5 text-lg font-semibold"><History className="size-5" /> Payment History</h2>
      <p className="mt-0.5 text-[15px] text-muted-foreground">Salaries already paid to you. Choose a period, open a row for the breakdown, or download the payslip.</p>
      <div className="mt-4 flex items-center gap-3">
        <CalendarDays aria-hidden className="size-[18px] shrink-0 text-muted-foreground" />
        <Select value={period} onValueChange={(value) => setPeriod(value as Period)}>
          <SelectTrigger className="w-full max-w-[260px]" aria-label="Period"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="this-year">This year</SelectItem>
            <SelectItem value="last-year">Last year</SelectItem>
            <SelectItem value="all">All</SelectItem>
          </SelectContent>
        </Select>
        <span className="tabular whitespace-nowrap text-sm text-muted-foreground">{year ?? 'Every year'}</span>
      </div>

      <div className="mt-5">
        {payslips.isLoading ? (
          <div className="space-y-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
        ) : payslips.error ? (
          <ErrorState onRetry={() => void payslips.refetch()} />
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <CircleAlert className="size-9 text-muted-foreground/50" strokeWidth={1.5} />
            <p className="mt-3 text-[15px] text-muted-foreground">No payment records found yet.</p>
            <p className="mt-1 max-w-sm text-[13px] text-muted-foreground">{period === 'all' ? 'Each salary your employer pays will be listed here with its payslip.' : 'Nothing was paid in this period. Try another one above.'}</p>
          </div>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-card-border bg-background">
            {rows.map((payslip) => (
              <li key={payslip.id} className="flex items-center">
                <button type="button" onClick={() => setOpen(payslip)} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/50">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{periodLabel(payslip)}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
                      <PayslipStatus payslip={payslip} />
                      <span className="hidden sm:inline">Tap for the breakdown</span>
                    </span>
                  </span>
                  <MoneyText value={payslip.netPay} className="text-[15px] font-semibold" />
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </button>
                <button type="button" aria-label={`Download payslip for ${periodLabel(payslip)}`} onClick={() => onDownload(payslip)} className="mr-2 flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
                  <Download className="size-[18px]" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <PayslipDialog payslip={open} onOpenChange={(next) => !next && setOpen(null)} onDownload={onDownload} />
    </Card>
  )
}
