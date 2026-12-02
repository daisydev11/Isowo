const moneyFormat = new Intl.NumberFormat('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const wholeFormat = new Intl.NumberFormat('en-NG', { maximumFractionDigits: 0 })

/** ₦12,500.00. Pass `compact` to drop the kobo: ₦12,500. */
export function formatMoney(value: number, options: { compact?: boolean } = {}): string {
  const sign = value < 0 ? '-' : ''
  const abs = Math.abs(value)
  return `${sign}₦${options.compact ? wholeFormat.format(abs) : moneyFormat.format(abs)}`
}

export function formatNumber(value: number): string {
  return wholeFormat.format(value)
}

export function formatPercent(value: number, digits = 1): string {
  return `${Number.isFinite(value) ? value.toFixed(digits) : '0.0'}%`
}

/** 2 Dec 2026 */
export function formatDate(input: string | Date): string {
  return new Date(input).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** 2 Dec */
export function formatDayMonth(input: string | Date): string {
  return new Date(input).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

/** Wednesday, 2 December 2026 */
export function formatLongDate(input: string | Date): string {
  const d = new Date(input)
  const weekday = d.toLocaleDateString('en-GB', { weekday: 'long' })
  const rest = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  return `${weekday}, ${rest}`
}

/** 12/2/2026, 1:01:51 PM */
export function formatDateTime(input: string | Date): string {
  return new Date(input).toLocaleString('en-US')
}

export function formatTime(input: string | Date): string {
  return new Date(input).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

export function initials(name: string, max = 2): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, max)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? ''
}

export function greeting(now = new Date()): string {
  const hour = now.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`
}
