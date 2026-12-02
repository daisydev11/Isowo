import { Badge } from '@/components/ui/badge'
import type { Promotion } from '@/types'
import { formatDate, formatMoney } from '@/utils/format'

export type PromotionStatus = 'live' | 'scheduled' | 'ended' | 'paused' | 'archived'

/** Mirrors the checkout rule: a promotion is usable only while it is switched on and inside its dates. */
export function promotionStatus(promotion: Promotion, at = new Date()): PromotionStatus {
  if (promotion.archived) return 'archived'
  if (!promotion.active) return 'paused'
  if (promotion.startsAt && new Date(promotion.startsAt) > at) return 'scheduled'
  if (promotion.endsAt && new Date(promotion.endsAt) < at) return 'ended'
  return 'live'
}

export const STATUS_LABELS: Record<PromotionStatus, string> = { live: 'Live', scheduled: 'Scheduled', ended: 'Ended', paused: 'Paused', archived: 'Archived' }
const STATUS_VARIANT = { live: 'success', scheduled: 'primary', ended: 'neutral', paused: 'warning', archived: 'outline' } as const

export function PromotionStatusPill({ status }: { status: PromotionStatus }) {
  return <Badge variant={STATUS_VARIANT[status]} className="px-2.5 py-1">{STATUS_LABELS[status]}</Badge>
}

export const promotionValue = (promotion: Pick<Promotion, 'type' | 'value'>) => (promotion.type === 'percent' ? `${promotion.value}% off` : `${formatMoney(promotion.value)} off`)

export function promotionDates(promotion: Promotion): string {
  if (promotion.startsAt && promotion.endsAt) return `${formatDate(promotion.startsAt)} to ${formatDate(promotion.endsAt)}`
  if (promotion.startsAt) return `From ${formatDate(promotion.startsAt)}`
  if (promotion.endsAt) return `Until ${formatDate(promotion.endsAt)}`
  return 'No end date'
}
