/** The one thing a delivery provider has to do. Add a provider by writing another of these. */
export interface OutgoingEmail {
  /** "Isowo <no-reply@your-domain>" */
  from: string
  to: string
  toName?: string
  replyTo?: string
  subject: string
  html: string
  text: string
  /** Stops a retried request from sending the same email twice, where the provider supports it. */
  idempotencyKey?: string
}

export interface SendResult {
  /** The provider's own id for the message, when it gives one. */
  messageId: string | null
}

export interface EmailProvider {
  readonly name: string
  send(email: OutgoingEmail): Promise<SendResult>
}

export class ProviderError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ProviderError'
  }
}
