import { useEffect, useRef, useState } from 'react'
import { FormField, MoneyText, SlideOver } from '@/components/shared'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAppMutation } from '@/hooks/useAppMutation'
import { createPayslip, type PayslipInput } from '@/services'
import type { StaffMember } from '@/types'
import { formatMoney } from '@/utils/format'

export interface PayslipFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Staff who do not have a payslip for this period yet. */
  staff: StaffMember[]
  /** Pre-selects a person when opened from their row. */
  staffId?: string
  period: { label: string; start: string; end: string }
  commissionFor: (staff: StaffMember) => number
}

type Amounts = Record<'baseSalary' | 'commission' | 'transportAllowance' | 'deductions', string>
const FIELDS: { key: keyof Amounts; label: string; placeholder: string; hint?: string }[] = [
  { key: 'baseSalary', label: 'Salary', placeholder: 'e.g. 120000' },
  { key: 'commission', label: 'Commission', placeholder: 'e.g. 15000', hint: 'Filled in from the sales this person billed in the period.' },
  { key: 'transportAllowance', label: 'Allowances', placeholder: 'e.g. 20000', hint: 'Transport and any other allowance.' },
  { key: 'deductions', label: 'Deductions', placeholder: 'e.g. 5000', hint: 'Tax, pension, advances or lateness.' },
]
const EMPTY: Amounts = { baseSalary: '', commission: '', transportAllowance: '', deductions: '' }

export function PayslipForm({ open, onOpenChange, staff, staffId, period, commissionFor }: PayslipFormProps) {
  const [selected, setSelected] = useState('')
  const [amounts, setAmounts] = useState<Amounts>(EMPTY)
  const [paid, setPaid] = useState(false)
  const [touched, setTouched] = useState(false)
  const salaryRef = useRef<HTMLInputElement>(null)

  const fill = (id: string) => {
    const member = staff.find((s) => s.id === id)
    setSelected(id)
    setAmounts(member ? { baseSalary: String(member.monthlySalary || ''), commission: String(commissionFor(member) || ''), transportAllowance: String(member.transportAllowance || ''), deductions: '' } : EMPTY)
  }
  useEffect(() => {
    if (!open) return
    fill(staffId ?? staff[0]?.id ?? '')
    setPaid(false)
    setTouched(false)
    // Only when the panel opens: later edits belong to the user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, staffId])

  const num = (key: keyof Amounts) => Math.max(0, Number(amounts[key]) || 0)
  const net = num('baseSalary') + num('commission') + num('transportAllowance') - num('deductions')
  const member = staff.find((s) => s.id === selected)
  const errors = {
    staff: !member ? 'Choose a staff member' : null,
    baseSalary: num('baseSalary') + num('commission') + num('transportAllowance') <= 0 ? 'Enter a salary above zero' : null,
    deductions: net < 0 ? 'Deductions cannot be more than the pay' : null,
  }
  const invalid = Boolean(errors.staff || errors.baseSalary || errors.deductions)

  const save = useAppMutation((input: PayslipInput) => createPayslip(input), {
    success: (slip) => ({ title: 'Payslip created', detail: `${member?.fullName ?? 'Staff'} · ${formatMoney(slip.netPay)} for ${period.label}.` }),
    errorTitle: 'Payslip not created',
    onSuccess: () => onOpenChange(false),
  })
  const submit = () => {
    setTouched(true)
    if (invalid || !member) { if (!errors.staff) salaryRef.current?.focus(); return }
    save.mutate({ staffId: member.id, periodStart: period.start, periodEnd: period.end, baseSalary: num('baseSalary'), commission: num('commission'), transportAllowance: num('transportAllowance'), deductions: num('deductions'), paid })
  }

  return (
    <SlideOver open={open} onOpenChange={onOpenChange} title="Create payslip" description={`Pay for ${period.label}. It appears in this person's My Payroll straight away.`} onSubmit={submit} submitLabel="Create payslip" submitting={save.isPending} submitFaded={invalid}>
      <FormField label="Staff member" htmlFor="payslip-staff" error={touched ? errors.staff : null}>
        <Select value={selected} onValueChange={fill}>
          <SelectTrigger id="payslip-staff" invalid={touched && Boolean(errors.staff)}><SelectValue placeholder="Choose a staff member" /></SelectTrigger>
          <SelectContent>{staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.fullName} · {s.staffCode}</SelectItem>)}</SelectContent>
        </Select>
      </FormField>
      {FIELDS.map((field) => {
        const error = touched && (field.key === 'baseSalary' || field.key === 'deductions') ? errors[field.key] : null
        return (
          <FormField key={field.key} label={`${field.label} (₦)`} htmlFor={`payslip-${field.key}`} error={error} hint={field.hint}>
            <Input ref={field.key === 'baseSalary' ? salaryRef : undefined} id={`payslip-${field.key}`} type="number" min={0} inputMode="decimal" placeholder={field.placeholder} invalid={Boolean(error)} value={amounts[field.key]} onBlur={() => setTouched(true)} onChange={(e) => setAmounts((a) => ({ ...a, [field.key]: e.target.value }))} />
          </FormField>
        )
      })}
      <div className="flex items-center justify-between rounded-xl border border-primary/20 bg-primary-soft px-4 py-3">
        <span className="text-[15px] font-medium">Net pay</span>
        <MoneyText value={net} className="text-lg font-bold" />
      </div>
      <label className="flex items-center gap-3 text-[15px]">
        <Checkbox checked={paid} onCheckedChange={(v) => setPaid(v === true)} />
        Mark as paid now
      </label>
    </SlideOver>
  )
}
