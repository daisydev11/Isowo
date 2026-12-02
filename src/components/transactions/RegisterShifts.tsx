import { LockKeyhole, LockKeyholeOpen, Wallet } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { EmptyState, FormField, MoneyText, SlideOver } from '@/components/shared'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { useAppMutation } from '@/hooks/useAppMutation'
import { useSession } from '@/hooks/useAuth'
import { useStoredState } from '@/hooks/useStoredState'
import { recordActivity } from '@/services'
import type { Sale } from '@/types'
import { formatDate, formatMoney, formatTime } from '@/utils/format'
import { newId } from '@/utils/id'

interface RegisterShift {
  id: string
  openedAt: string
  openedBy: string
  openingCash: number
  closedAt?: string
  closedBy?: string
  closingCash?: number
  expectedCash?: number
  variance?: number
}

const isMoney = (text: string) => /^\d[\d,]*(\.\d+)?$/.test(text.trim())
const toNumber = (text: string) => Number(text.replace(/,/g, ''))
const when = (iso: string) => `${formatDate(iso)}, ${formatTime(iso)}`

function varianceText(variance: number): string {
  if (variance === 0) return 'Balanced'
  return `${formatMoney(Math.abs(variance))} ${variance > 0 ? 'over' : 'short'}`
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div className="flex justify-between gap-3 text-sm"><span className="text-muted-foreground">{label}</span><span className="tabular text-right font-medium">{children}</span></div>
}

/** Open a cash register shift with a float, then close it by counting the drawer. Kept on this device. */
export function RegisterShifts({ open, onOpenChange, sales }: { open: boolean; onOpenChange: (open: boolean) => void; sales: Sale[] }) {
  const { business, store, user } = useSession()
  const [shifts, setShifts] = useStoredState<RegisterShift[]>(`isowo.registerShifts.${business.id}.${store.id}`, [])
  const [cash, setCash] = useState('')
  const [error, setError] = useState<string | null>(null)
  const field = useRef<HTMLInputElement>(null)
  const current = shifts.find((s) => !s.closedAt)
  const history = shifts.filter((s) => s.closedAt).slice(0, 10)

  // Cash taken since the shift opened, from sales that still stand.
  const cashSales = current
    ? sales.filter((s) => s.status === 'completed').flatMap((s) => s.payments).filter((p) => p.method === 'cash' && p.paidAt >= current.openedAt).reduce((sum, p) => sum + p.amount, 0)
    : 0
  const expected = current ? current.openingCash + cashSales : 0
  const counted = isMoney(cash) ? toNumber(cash) : null
  const variance = counted === null ? null : Math.round((counted - expected) * 100) / 100

  const log = useAppMutation(recordActivity, {
    success: (_entry, input) =>
      input.action === 'CASH_REGISTER_OPEN'
        ? { title: 'Shift opened', detail: `The register is open with ${formatMoney(Number(input.details?.openingCash ?? 0))} in the drawer.` }
        : { title: 'Shift closed', detail: `Drawer counted at ${formatMoney(Number(input.details?.closingCash ?? 0))}. ${varianceText(Number(input.details?.variance ?? 0))}.` },
    errorTitle: 'Shift not saved',
  })

  const check = () => (isMoney(cash) ? null : current ? 'Enter the cash you counted in the drawer, in figures.' : 'Enter the cash in the drawer at the start, in figures. Use 0 if it is empty.')
  const submit = () => {
    const problem = check()
    setError(problem)
    if (problem) { field.current?.focus(); return }
    const amount = toNumber(cash)
    const now = new Date().toISOString()
    if (!current) {
      const shift: RegisterShift = { id: newId(), openedAt: now, openedBy: user.fullName, openingCash: amount }
      setShifts((list) => [shift, ...list])
      log.mutate({ action: 'CASH_REGISTER_OPEN', resourceType: 'Cash Register', resourceId: shift.id, summary: `Opened register shift at ${store.name} with ${formatMoney(amount)}`, details: { openingCash: amount, store: store.name } })
    } else {
      const diff = Math.round((amount - expected) * 100) / 100
      setShifts((list) => list.map((s) => (s.id === current.id ? { ...s, closedAt: now, closedBy: user.fullName, closingCash: amount, expectedCash: expected, variance: diff } : s)))
      log.mutate({ action: 'CASH_REGISTER_CLOSE', resourceType: 'Cash Register', resourceId: current.id, summary: `Closed register shift at ${store.name}: ${varianceText(diff)}`, details: { openingCash: current.openingCash, cashSales, expectedCash: expected, closingCash: amount, variance: diff } })
    }
    setCash('')
  }

  return (
    <SlideOver open={open} onOpenChange={onOpenChange} title="Register Shifts" description={`Track the cash drawer at ${store.name} from open to close.`} onSubmit={submit} submitLabel={current ? 'Close shift' : 'Open shift'} submitting={log.isPending}>
      <div className="space-y-3 rounded-xl border border-card-border bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-[15px] font-semibold">{current ? <LockKeyholeOpen className="size-[18px]" /> : <LockKeyhole className="size-[18px]" />} {current ? 'Shift in progress' : 'Register closed'}</p>
          <Badge variant={current ? 'success' : 'neutral'} shape="pill">{current ? 'Open' : 'Closed'}</Badge>
        </div>
        {current ? (
          <div className="space-y-2">
            <Fact label="Opened">{when(current.openedAt)}</Fact>
            <Fact label="Opened by">{current.openedBy}</Fact>
            <Fact label="Opening cash"><MoneyText value={current.openingCash} /></Fact>
            <Fact label="Cash taken since"><MoneyText value={cashSales} /></Fact>
            <div className="border-t border-border pt-2"><Fact label="Expected in drawer"><MoneyText value={expected} className="font-bold" /></Fact></div>
          </div>
        ) : (
          <p className="text-[13px] text-muted-foreground">Count the cash in the drawer and open a shift before the first sale of the day.</p>
        )}
      </div>

      <FormField
        label={current ? 'Closing cash counted (₦)' : 'Opening cash (₦)'}
        htmlFor="shift-cash"
        error={error}
        hint={current && variance !== null ? <span className={variance === 0 ? 'text-success' : 'text-warning'}>Variance: {varianceText(variance)}</span> : current ? 'Cash sales are added to the opening cash to work out what should be there.' : 'The float you start the day with.'}
      >
        <Input id="shift-cash" ref={field} inputMode="decimal" value={cash} invalid={Boolean(error)} placeholder="e.g. 20000" onChange={(e) => { setCash(e.target.value); setError(null) }} onBlur={() => setError(cash.trim() ? check() : null)} />
      </FormField>

      <div>
        <h3 className="mb-2 text-sm font-semibold">Past shifts</h3>
        {history.length === 0 ? (
          <EmptyState icon={Wallet} size="compact" title="No closed shifts yet" description="Each shift you close is listed here with what was counted and any difference." />
        ) : (
          <ul className="space-y-2">
            {history.map((shift) => (
              <li key={shift.id} className="space-y-1.5 rounded-xl border border-card-border bg-background p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">{when(shift.openedAt)}</p>
                  <Badge variant={shift.variance === 0 ? 'success' : 'warning'}>{varianceText(shift.variance ?? 0)}</Badge>
                </div>
                <Fact label="Closed">{shift.closedAt ? when(shift.closedAt) : ''} · {shift.closedBy}</Fact>
                <Fact label="Opening / expected"><MoneyText value={shift.openingCash} compact /> / <MoneyText value={shift.expectedCash ?? 0} compact /></Fact>
                <Fact label="Counted"><MoneyText value={shift.closingCash ?? 0} compact /></Fact>
              </li>
            ))}
          </ul>
        )}
      </div>
    </SlideOver>
  )
}
