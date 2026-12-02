/** Asks the send-email Edge Function for one of the product's own emails. */
import type { EmailRequest, EmailResponse } from '../../../supabase/functions/send-email/types'
import { readJson, writeJson } from '@/utils/storage'
import { ServiceError } from '../errors'
import { db } from './core'

export interface EmailOutcome { sent: boolean; reason?: string }

interface FunctionFailure { context?: Response; message?: string }

async function invoke(request: EmailRequest): Promise<EmailOutcome> {
  const { data, error } = await db().functions.invoke<EmailResponse>('send-email', { body: request })
  if (error) {
    const failure = error as FunctionFailure
    const body = failure.context ? ((await failure.context.json().catch(() => null)) as EmailResponse | null) : null
    if (body && 'error' in body) throw new ServiceError(body.error.message, body.error.code)
    throw new ServiceError('The email could not be sent. Try again in a few minutes.', 'delivery_failed')
  }
  if (data && 'error' in data) throw new ServiceError(data.error.message, data.error.code)
  return data && 'sent' in data ? (data.sent ? { sent: true } : { sent: false, reason: data.reason }) : { sent: false, reason: 'no_answer' }
}

/** For emails the user asked for by name (a receipt): failures are reported. */
export const sendEmail = invoke

/**
 * For emails that follow an event (welcome, invitation, payslip ...). The
 * event itself has already succeeded, so a failed email must never undo it
 * or interrupt the user: it is noted in the console and the email log.
 */
export function sendEmailSettled(request: EmailRequest): Promise<void> {
  return invoke(request).then(() => undefined, (problem: unknown) => {
    console.warn(`Isowo: the "${request.kind}" email was not sent.`, problem instanceof Error ? problem.message : problem)
  })
}

/** The same, without waiting for the answer. */
export function sendEmailQuietly(request: EmailRequest): void {
  void sendEmailSettled(request)
}

/**
 * For emails that are due at most once a day (low-stock digest, trial ending).
 * The server is the judge of whether one is due; this only avoids asking it on
 * every sale. The day is marked once the server has answered, so a request that
 * failed on the way is tried again next time.
 */
export function sendDailyEmail(storageKey: string, request: EmailRequest): void {
  const today = new Date().toISOString().slice(0, 10)
  if (readJson<string>(storageKey, '') === today) return
  void invoke(request).then(
    () => writeJson(storageKey, today),
    (problem: unknown) => console.warn(`Isowo: the "${request.kind}" email was not sent.`, problem instanceof Error ? problem.message : problem),
  )
}
