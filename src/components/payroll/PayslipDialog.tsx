import { Download } from 'lucide-react'
import { MoneyText } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { Payslip } from '@/types'
import { formatDate } from '@/utils/format'
import { periodLabel } from './payslipFile'

function Line({ label, value, negative }: { label: string; value: number; negative?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 text-[15px]">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{negative && value > 0 ? '−' : ''}<MoneyText value={value} /></dd>
    </div>
  )
}

export function PayslipStatus({ payslip }: { payslip: Payslip }) {
  return payslip.status === 'paid' ? <Badge variant="success" shape="pill">Paid</Badge> : <Badge variant="warning" shape="pill">Pending</Badge>
}

export interface PayslipDialogProps {
  payslip: Payslip | null
  onOpenChange: (open: boolean) => void
  onDownload: (payslip: Payslip) => void
}

/** The breakdown behind one payment: salary, allowances, deductions, net pay and status. */
export function PayslipDialog({ payslip, onOpenChange, onDownload }: PayslipDialogProps) {
  return (
    <Dialog open={Boolean(payslip)} onOpenChange={onOpenChange}>
      <DialogContent>
        {payslip && (
          <>
            <DialogHeader>
              <DialogTitle>{periodLabel(payslip)}</DialogTitle>
              <DialogDescription>{formatDate(payslip.periodStart)} to {formatDate(payslip.periodEnd)}</DialogDescription>
            </DialogHeader>
            <dl className="divide-y divide-border">
              <Line label="Base salary" value={payslip.baseSalary} />
              <Line label="Commission" value={payslip.commission} />
              <Line label="Transport allowance" value={payslip.transportAllowance} />
              <Line label="Deductions" value={payslip.deductions} negative />
            </dl>
            <div className="mt-3 flex items-center justify-between gap-4 rounded-xl bg-primary-soft px-4 py-3.5">
              <span className="text-[15px] font-semibold">Net pay</span>
              <MoneyText value={payslip.netPay} className="text-xl font-bold" />
            </div>
            <div className="mt-4 flex items-center justify-between gap-4 text-sm">
              <span className="text-muted-foreground">Status</span>
              <span className="flex items-center gap-2">
                {payslip.paidAt && <span className="text-muted-foreground">Paid on {formatDate(payslip.paidAt)}</span>}
                <PayslipStatus payslip={payslip} />
              </span>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
              <Button onClick={() => onDownload(payslip)}><Download /> Download payslip</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
