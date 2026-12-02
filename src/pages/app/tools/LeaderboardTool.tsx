import { Award, Crown, Receipt, Star, Trophy } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Avatar, DataTable, EmptyState, MoneyText, PageHeader, StatCard, StatGrid, type DataTableColumn } from '@/components/shared'
import { PeriodControl, usePeriod } from '@/components/tools/PeriodControl'
import { rankStaff, type StaffSalesRow } from '@/components/tools/staffStats'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useSales, useStaffList } from '@/hooks/queries'
import { paths } from '@/navigation/paths'
import { STAFF_ROLE_LABELS } from '@/types'
import { cn } from '@/utils/cn'
import { formatNumber, plural } from '@/utils/format'

const PLACES = ['1st', '2nd', '3rd']

export default function LeaderboardTool() {
  const { period, setPeriod, range, text, name } = usePeriod('30d')
  const staff = useStaffList({ deactivated: false })
  const sales = useSales({ range, status: 'completed', allStores: true })
  const rows = useMemo(() => rankStaff(staff.data ?? [], sales.data ?? []), [staff.data, sales.data])
  const loading = staff.isLoading || sales.isLoading
  const leader = rows[0]?.count ? rows[0] : null
  const podium = rows.filter((r) => r.count > 0).slice(0, 3)

  const columns: DataTableColumn<StaffSalesRow>[] = [
    { key: 'rank', header: 'Rank', className: 'w-16', cell: (r) => <span className={cn('tabular inline-flex size-8 items-center justify-center rounded-full text-sm font-bold', r.rank === 1 && r.count > 0 ? 'bg-primary text-primary-foreground' : 'bg-muted')}>{r.rank}</span> },
    { key: 'staff', header: 'Staff Member', cell: (r) => <div className="flex items-center gap-3"><Avatar name={r.staff.fullName} /><div className="min-w-0"><p className="truncate font-semibold">{r.staff.fullName}</p><p className="text-[13px] text-muted-foreground">{STAFF_ROLE_LABELS[r.staff.role]} · {r.staff.staffCode}</p></div></div> },
    { key: 'count', header: 'Sales', align: 'right', cell: (r) => <span className="tabular">{formatNumber(r.count)}</span> },
    { key: 'value', header: 'Sales value', align: 'right', cell: (r) => <MoneyText value={r.value} className="font-semibold" /> },
    { key: 'points', header: 'Points', align: 'right', cell: (r) => <Badge variant={r.points > 0 ? 'primary' : 'neutral'} shape="pill"><Star /> {formatNumber(r.points)}</Badge> },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Leaderboard"
        help="Staff ranked by the value of sales they billed. Points: 10 for each sale, plus 1 for every ₦1,000 sold."
        subtitle={<span className="tabular">{name} · {text}</span>}
        actions={<PeriodControl value={period} onChange={setPeriod} />}
      />
      <StatGrid columns={3}>
        <StatCard label="Top seller" icon={Crown} variant="highlight" loading={loading} value={leader ? leader.staff.fullName : 'No sales yet'} caption={leader ? <><MoneyText value={leader.value} /> from {plural(leader.count, 'sale')}</> : 'The first sale takes the lead'} />
        <StatCard label="Sales billed" icon={Receipt} loading={loading} value={formatNumber(rows.reduce((sum, r) => sum + r.count, 0))} caption={<><MoneyText value={rows.reduce((sum, r) => sum + r.value, 0)} /> in total</>} />
        <StatCard label="Points awarded" icon={Award} loading={loading} value={formatNumber(rows.reduce((sum, r) => sum + r.points, 0))} caption="10 a sale, plus 1 per ₦1,000" />
      </StatGrid>
      {podium.length > 1 && (
        <div className="grid gap-4 md:grid-cols-3">
          {podium.map((r, i) => (
            <Card key={r.staff.id} className={cn('flex items-center gap-4 p-5', i === 0 && 'border-primary/25 bg-primary-soft')}>
              <Avatar name={r.staff.fullName} size={48} />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold uppercase tracking-[0.6px] text-muted-foreground">{PLACES[i]} place</p>
                <p className="truncate text-base font-semibold">{r.staff.fullName}</p>
                <p className="tabular text-[13px] text-muted-foreground"><MoneyText value={r.value} compact /> · {formatNumber(r.points)} pts</p>
              </div>
              {i === 0 && <Trophy className="size-6 shrink-0 text-primary" />}
            </Card>
          ))}
        </div>
      )}
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.staff.id}
        loading={loading}
        error={staff.error ?? sales.error}
        onRetry={() => { void staff.refetch(); void sales.refetch() }}
        minWidth={600}
        empty={<EmptyState icon={Trophy} title="Nobody to rank yet" description="Add staff and record sales under their logins to see who is leading." action={<Button asChild><Link to={paths.staff}>Go to Staff</Link></Button>} />}
      />
    </div>
  )
}
