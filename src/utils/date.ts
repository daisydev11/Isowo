import type { DateRange, PeriodKey } from '@/types'

const DAY = 86_400_000

export function startOfDay(d: Date): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

export function endOfDay(d: Date): Date {
  const x = new Date(d)
  x.setHours(23, 59, 59, 999)
  return x
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * DAY)
}

/** yyyy-mm-dd in local time, for date inputs and day keys. */
export function dayKey(d: Date | string): string {
  const x = new Date(d)
  const m = `${x.getMonth() + 1}`.padStart(2, '0')
  const day = `${x.getDate()}`.padStart(2, '0')
  return `${x.getFullYear()}-${m}-${day}`
}

export function inRange(iso: string, range: DateRange): boolean {
  const t = new Date(iso).getTime()
  return t >= new Date(range.from).getTime() && t <= new Date(range.to).getTime()
}

/** Turns a period chip into a concrete range plus the range it is compared with. */
export function resolvePeriod(period: PeriodKey, custom?: DateRange, now = new Date()): { range: DateRange; compare: DateRange | null } {
  const to = endOfDay(now)
  let from: Date
  let compareFrom: Date | null
  let compareTo: Date | null

  switch (period) {
    case 'today':
      from = startOfDay(now)
      compareFrom = addDays(from, -1)
      compareTo = endOfDay(addDays(now, -1))
      break
    case '7d':
    case '30d': {
      const days = period === '7d' ? 7 : 30
      from = startOfDay(addDays(now, -(days - 1)))
      compareFrom = addDays(from, -days)
      compareTo = endOfDay(addDays(from, -1))
      break
    }
    case 'month':
      from = new Date(now.getFullYear(), now.getMonth(), 1)
      compareFrom = new Date(now.getFullYear(), now.getMonth() - 1, 1)
      compareTo = endOfDay(new Date(now.getFullYear(), now.getMonth() - 1, now.getDate()))
      break
    case 'year':
      from = new Date(now.getFullYear(), 0, 1)
      compareFrom = new Date(now.getFullYear() - 1, 0, 1)
      compareTo = endOfDay(new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()))
      break
    case 'custom': {
      const range = custom ?? { from: startOfDay(now).toISOString(), to: to.toISOString() }
      const span = new Date(range.to).getTime() - new Date(range.from).getTime()
      const cTo = new Date(new Date(range.from).getTime() - 1)
      return { range, compare: { from: new Date(cTo.getTime() - span).toISOString(), to: cTo.toISOString() } }
    }
    case 'all':
    default:
      return { range: { from: new Date(2000, 0, 1).toISOString(), to: to.toISOString() }, compare: null }
  }

  return {
    range: { from: from.toISOString(), to: to.toISOString() },
    compare: compareFrom && compareTo ? { from: compareFrom.toISOString(), to: compareTo.toISOString() } : null,
  }
}

export function eachDay(range: DateRange): Date[] {
  const days: Date[] = []
  let cursor = startOfDay(new Date(range.from))
  const end = new Date(range.to).getTime()
  while (cursor.getTime() <= end && days.length < 400) {
    days.push(cursor)
    cursor = addDays(cursor, 1)
  }
  return days
}
