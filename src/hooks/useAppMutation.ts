import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query'
import { errorMessage, notify } from '@/utils/toast'
import { queryKeys } from './queryKeys'

export interface AppMutationOptions<TData, TInput> {
  /** Toast shown on success. Return null to stay silent. */
  success?: (data: TData, input: TInput) => { title: string; detail?: string } | null
  /** Bold title of the error toast. The service's message is the detail line. */
  errorTitle?: string
  onSuccess?: (data: TData, input: TInput) => void
  /** Set when the session itself changes (business name, stores). */
  refreshSession?: boolean
}

/**
 * Wraps a service call that changes data. On success it refreshes every cached
 * query except the session (records feed each other: a sale moves stock, the
 * dashboard, the checklist and the Activity Log) and fires the success toast.
 * On failure it fires an error toast with the service's message.
 */
export function useAppMutation<TData, TInput = void>(
  mutationFn: (input: TInput) => Promise<TData>,
  options: AppMutationOptions<TData, TInput> = {},
): UseMutationResult<TData, Error, TInput> {
  const client = useQueryClient()
  return useMutation<TData, Error, TInput>({
    mutationFn,
    onSuccess: (data, input) => {
      void client.invalidateQueries({ predicate: (query) => options.refreshSession || query.queryKey[0] !== queryKeys.session[0] })
      const message = options.success?.(data, input)
      if (message) notify.success(message.title, message.detail)
      options.onSuccess?.(data, input)
    },
    onError: (error) => notify.error(options.errorTitle ?? 'That did not work', errorMessage(error)),
  })
}
