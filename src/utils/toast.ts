import { toast } from 'sonner'

/**
 * Every toast has a bold title and one line of detail, and appears bottom right.
 *   notify.success('Customer saved', 'Ngozi Eze is now in your customer list.')
 */
export const notify = {
  success: (title: string, detail?: string) => toast(title, { description: detail }),
  error: (title: string, detail?: string) => toast.error(title, { description: detail }),
  info: (title: string, detail?: string) => toast(title, { description: detail }),
}

/** Turns anything thrown by a service into a line the user can read. */
export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  return error instanceof Error && error.message ? error.message : fallback
}
