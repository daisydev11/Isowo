/**
 * Picks the delivery provider from the function's secrets.
 *   EMAIL_PROVIDER=resend (default)  needs RESEND_API_KEY
 *   EMAIL_PROVIDER=smtp              needs SMTP_HOST (and SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE)
 * To add another provider, write an EmailProvider and add a case here.
 */
import { resendProvider } from './resend.ts'
import { smtpProvider } from './smtp.ts'
import { ProviderError, type EmailProvider } from './types.ts'

export function providerFromEnv(env: (name: string) => string | undefined): EmailProvider {
  const choice = (env('EMAIL_PROVIDER') ?? 'resend').toLowerCase()
  if (choice === 'resend') {
    const key = env('RESEND_API_KEY')
    if (!key) throw new ProviderError('RESEND_API_KEY is not set.')
    return resendProvider(key, env('RESEND_API_URL') || undefined)
  }
  if (choice === 'smtp') {
    const host = env('SMTP_HOST')
    if (!host) throw new ProviderError('SMTP_HOST is not set.')
    const port = Number(env('SMTP_PORT') ?? 587)
    return smtpProvider({ host, port, user: env('SMTP_USER'), pass: env('SMTP_PASS'), secure: (env('SMTP_SECURE') ?? String(port === 465)) === 'true' })
  }
  throw new ProviderError(`Unknown EMAIL_PROVIDER "${choice}". Use "resend" or "smtp".`)
}
