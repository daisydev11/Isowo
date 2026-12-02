/** Delivery through Resend's HTTP API (https://resend.com/docs/api-reference/emails/send-email). */
import { ProviderError, type EmailProvider, type OutgoingEmail, type SendResult } from './types.ts'

const DEFAULT_ENDPOINT = 'https://api.resend.com/emails'

const address = (email: string, name?: string): string => (name ? `${name.replace(/[<>"\r\n]/g, '')} <${email}>` : email)

export function resendProvider(apiKey: string, endpoint = DEFAULT_ENDPOINT): EmailProvider {
  return {
    name: 'resend',
    async send(email: OutgoingEmail): Promise<SendResult> {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          ...(email.idempotencyKey ? { 'Idempotency-Key': email.idempotencyKey } : {}),
        },
        body: JSON.stringify({
          from: email.from,
          to: [address(email.to, email.toName)],
          subject: email.subject,
          html: email.html,
          text: email.text,
          ...(email.replyTo ? { reply_to: email.replyTo } : {}),
        }),
      })
      const body: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        const message = body && typeof body === 'object' && 'message' in body ? String((body as { message: unknown }).message) : response.statusText
        throw new ProviderError(`Resend answered ${response.status}: ${message}`)
      }
      const id = body && typeof body === 'object' && 'id' in body ? String((body as { id: unknown }).id) : null
      return { messageId: id }
    },
  }
}
