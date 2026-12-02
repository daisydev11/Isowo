import { useMoneyMask } from '@/hooks/useMoneyMask'
import { cn } from '@/utils/cn'
import { formatMoney } from '@/utils/format'

export interface MoneyTextProps {
  value: number
  /**
   * When true the figure follows the dashboard Show/Hide button and turns into
   * dots while hidden. Leave false on ordinary pages, where money always shows.
   */
  maskable?: boolean
  /** Drop the kobo: ₦12,500. */
  compact?: boolean
  className?: string
}

export const MASK = '••••••'

export function MoneyText({ value, maskable = false, compact = false, className }: MoneyTextProps) {
  const { hidden } = useMoneyMask()
  if (maskable && hidden) {
    return <span className={cn('tracking-[2px]', className)} aria-label="Hidden amount">{MASK}</span>
  }
  return <span className={cn('tabular', className)}>{formatMoney(value, { compact })}</span>
}

/** For counts on the dashboard that are masked along with money. */
export function MaskedNumber({ value, className }: { value: number | string; className?: string }) {
  const { hidden } = useMoneyMask()
  return hidden ? <span className={cn('tracking-[2px]', className)} aria-label="Hidden figure">••</span> : <span className={cn('tabular', className)}>{value}</span>
}
