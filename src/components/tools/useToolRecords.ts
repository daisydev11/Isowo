import { useQuery } from '@tanstack/react-query'
import { listToolRecords } from '@/services'
import type { ToolRecordKind } from '@/types'

/** Purchase orders, quotes, bookings or stock transfers for the selected store. */
export const useToolRecords = (kind: ToolRecordKind) => useQuery({ queryKey: ['tools', 'list', kind], queryFn: () => listToolRecords(kind) })
