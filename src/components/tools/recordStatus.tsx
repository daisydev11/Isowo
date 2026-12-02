import { Badge, type BadgeProps } from '@/components/ui/badge'
import type { ToolRecordStatus } from '@/types'

export const STATUS_META: Record<ToolRecordStatus, { label: string; variant: BadgeProps['variant'] }> = {
  draft: { label: 'Draft', variant: 'outline' },
  ordered: { label: 'Ordered', variant: 'primary' },
  received: { label: 'Received', variant: 'success' },
  cancelled: { label: 'Cancelled', variant: 'neutral' },
  sent: { label: 'Sent', variant: 'primary' },
  accepted: { label: 'Accepted', variant: 'success' },
  declined: { label: 'Declined', variant: 'danger-soft' },
  booked: { label: 'Booked', variant: 'primary' },
  completed: { label: 'Completed', variant: 'success' },
  no_show: { label: 'No-show', variant: 'warning' },
  pending: { label: 'In transit', variant: 'warning' },
}

export function StatusBadge({ status }: { status: ToolRecordStatus }) {
  return <Badge variant={STATUS_META[status].variant}>{STATUS_META[status].label}</Badge>
}
