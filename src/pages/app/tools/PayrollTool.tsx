import { Banknote, CircleCheck, Clock3, FilePlus2, Plus, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Avatar, ConfirmDialog, DataTable, EmptyState, MoneyText, PageHeader, StatCard, StatGrid, type DataTableColumn } from '@/components/shared'
import { PayslipForm } from '@/components/tools/PayslipForm'
import { billedBy } from '@/components/tools/staffStats'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { usePayslips, useSales, useStaffList } from '@/hooks/queries'
import { useAppMutation } from '@/hooks/useAppMutation'
import { createPayslip, markPayslipPaid } from '@/services'
import type { Payslip, StaffMember } from '@/types'
import { dayKey, endOfDay } from '@/utils/date'
import { formatDate, formatMoney, plural } from '@/utils/format'

interface Row { staff: StaffMember; slip: Payslip | null }

/** The last six calendar months, newest first. */
function payPeriods() {
  const now = new Date()
  return Array.from({ length: 6 }, (_, back) => {
    const start = new Date(now.getFullYear(), now.getMonth() - back, 1)
    const end = endOfDay(new Date(now.getFullYear(), now.getMonth() - back + 1, 0))
    return { key: dayKey(start).slice(0, 7), label: start.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), start: start.toISOString(), end: end.toISOString() }
  })
}

export default function PayrollTool() {
  const periods = useMemo(payPeriods, [])
  const [periodKey, setPeriodKey] = useState(periods[0].key)
  const period = periods.find((p) => p.key === periodKey) ?? periods[0]
  const staff = useStaffList({ deactivated: false })
  const payslips = usePayslips()
  const sales = useSales({ range: { from: period.start, to: period.end }, status: 'completed', allStores: true })
  const [form, setForm] = useState<{ open: boolean; staffId?: string }>({ open: false })
  const [confirmRun, setConfirmRun] = useState(false)

  const commissionFor = (member: StaffMember) => {
    if (member.commissionRate <= 0) return 0
    const billed = (sales.data ?? []).filter((s) => billedBy(s, member)).reduce((sum, s) => sum + s.total, 0)
    return Math.round(billed * member.commissionRate) / 100
  }
  const rows = useMemo<Row[]>(() => {
    const inPeriod = (payslips.data ?? []).filter((p) => dayKey(p.periodEnd).slice(0, 7) === period.key)
    return (staff.data ?? []).map((member) => ({ staff: member, slip: inPeriod.find((p) => p.staffId === member.id) ?? null }))
  }, [staff.data, payslips.data, period.key])
  const slips = rows.flatMap((r) => (r.slip ? [r.slip] : []))
  const missing = rows.filter((r) => !r.slip).map((r) => r.staff)
  // Running payroll skips anyone with nothing to pay yet (an owner with no salary set, say).
  const payable = missing.filter((m) => m.monthlySalary + m.transportAllowance + commissionFor(m) > 0)
  const total = (status?: Payslip['status']) => slips.filter((s) => !status || s.status === status).reduce((sum, s) => sum + s.netPay, 0)

  const markPaid = useAppMutation((id: string) => markPayslipPaid(id), { success: (slip) => ({ title: 'Payslip marked paid', detail: `${formatMoney(slip.netPay)} recorded as paid today.` }), errorTitle: 'Could not mark as paid' })
  const runAll = useAppMutation(
    async (people: StaffMember[]) => {
      for (const m of people) await createPayslip({ staffId: m.id, periodStart: period.start, periodEnd: period.end, baseSalary: m.monthlySalary, commission: commissionFor(m), transportAllowance: m.transportAllowance })
      return people.length
    },
    { success: (count) => ({ title: 'Payroll run', detail: `${plural(count, 'payslip')} created for ${period.label}.` }), errorTitle: 'Payroll did not finish', onSuccess: () => setConfirmRun(false) },
  )

  const columns: DataTableColumn<Row>[] = [
    { key: 'staff', header: 'Staff Member', cell: (r) => <div className="flex items-center gap-3"><Avatar name={r.staff.fullName} /><div className="min-w-0"><p className="truncate font-semibold">{r.staff.fullName}</p><p className="text-[13px] text-muted-foreground">{r.staff.staffCode}</p></div></div> },
    { key: 'salary', header: 'Salary', align: 'right', hideBelow: 'md', cell: (r) => <MoneyText value={r.slip?.baseSalary ?? r.staff.monthlySalary} /> },
    { key: 'extras', header: 'Commission + allowances', align: 'right', hideBelow: 'lg', cell: (r) => <MoneyText value={r.slip ? r.slip.commission + r.slip.transportAllowance : commissionFor(r.staff) + r.staff.transportAllowance} /> },
    { key: 'deductions', header: 'Deductions', align: 'right', hideBelow: 'lg', cell: (r) => (r.slip ? <MoneyText value={r.slip.deductions} /> : <span className="text-muted-foreground">–</span>) },
    { key: 'net', header: 'Net pay', align: 'right', cell: (r) => (r.slip ? <MoneyText value={r.slip.netPay} className="font-semibold" /> : <span className="text-muted-foreground">Not created</span>) },
    {
      key: 'status', header: 'Status',
      cell: (r) => !r.slip ? <Badge variant="outline">No payslip</Badge> : r.slip.status === 'paid'
        ? <div><Badge variant="success"><CircleCheck /> Paid</Badge>{r.slip.paidAt && <p className="mt-1 text-[13px] text-muted-foreground">{formatDate(r.slip.paidAt)}</p>}</div>
        : <Badge variant="warning"><Clock3 /> Pending</Badge>,
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payroll"
        help="Create a payslip for each active staff member, then mark it paid when the money leaves. Staff see their own payslips under My Payroll."
        subtitle="Run pay for your team, one month at a time"
        actions={
          <>
            <div className="w-48"><Select value={periodKey} onValueChange={setPeriodKey}><SelectTrigger fieldSize="sm" className="h-10" aria-label="Pay period"><SelectValue /></SelectTrigger><SelectContent>{periods.map((p) => <SelectItem key={p.key} value={p.key}>{p.label}</SelectItem>)}</SelectContent></Select></div>
            <Button variant="outline" onClick={() => setForm({ open: true })} disabled={missing.length === 0}><Plus /> Create payslip</Button>
            <Button onClick={() => setConfirmRun(true)} disabled={payable.length === 0}><FilePlus2 /> Run payroll</Button>
          </>
        }
      />
      <StatGrid>
        <StatCard label="Staff on payroll" icon={Users} loading={staff.isLoading} value={rows.length} caption={missing.length ? `${missing.length} without a payslip` : 'Everyone has a payslip'} />
        <StatCard label="Total net pay" icon={Banknote} loading={payslips.isLoading} value={<MoneyText value={total()} />} caption={period.label} />
        <StatCard label="Paid" icon={CircleCheck} loading={payslips.isLoading} value={<MoneyText value={total('paid')} />} caption={plural(slips.filter((s) => s.status === 'paid').length, 'payslip')} />
        <StatCard label="Pending" icon={Clock3} loading={payslips.isLoading} variant={total('pending') > 0 ? 'warning' : 'default'} value={<MoneyText value={total('pending')} />} caption={plural(slips.filter((s) => s.status === 'pending').length, 'payslip')} />
      </StatGrid>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.staff.id}
        loading={staff.isLoading || payslips.isLoading}
        error={staff.error ?? payslips.error}
        onRetry={() => { void staff.refetch(); void payslips.refetch() }}
        minWidth={620}
        rowActions={(r) => !r.slip
          ? [{ label: 'Create payslip', icon: FilePlus2, onSelect: () => setForm({ open: true, staffId: r.staff.id }) }]
          : r.slip.status === 'pending' ? [{ label: 'Mark as paid', icon: CircleCheck, onSelect: () => markPaid.mutate((r.slip as Payslip).id) }] : []}
        empty={<EmptyState icon={Users} title="No active staff" description="Add a staff member with a monthly salary and they will show up here, ready for a payslip." />}
      />
      <PayslipForm open={form.open} onOpenChange={(open) => setForm((f) => ({ ...f, open }))} staff={missing} staffId={form.staffId} period={period} commissionFor={commissionFor} />
      <ConfirmDialog
        open={confirmRun}
        onOpenChange={setConfirmRun}
        title={`Run payroll for ${period.label}?`}
        description={`This creates ${plural(payable.length, 'pending payslip')} from each person's salary, commission and allowances.${payable.length < missing.length ? ` ${plural(missing.length - payable.length, 'person', 'people')} with no salary set will be skipped.` : ''} You can mark each one paid afterwards.`}
        confirmLabel="Create payslips"
        loading={runAll.isPending}
        onConfirm={() => runAll.mutate(payable)}
      />
    </div>
  )
}
