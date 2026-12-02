import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/hooks/queryKeys'
import { previewSaleTotals } from '@/services'
import type { Discount } from '@/types'
import { toInputLines, type CartLine } from './cart'

/** Running totals for the cart, worked out by the sales service so they match the final sale exactly. */
export function useSaleTotals(lines: CartLine[], discount: Discount | null, promotionId: string | null) {
  const input = { items: toInputLines(lines), discount, promotionId: promotionId ?? undefined }
  return useQuery({
    queryKey: [...queryKeys.sales.all, 'preview', input],
    queryFn: () => previewSaleTotals(input),
    placeholderData: keepPreviousData,
  })
}
