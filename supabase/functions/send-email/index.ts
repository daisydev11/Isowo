/**
 * send-email: the product's own emails (welcome, staff invitation, password
 * changed, payslip ready, low-stock digest, trial ending, customer receipt).
 *
 * The caller must be signed in. The function passes the caller's token to
 * public.prepare_email, which decides whether they may cause this email, who
 * receives it and what it says. Nothing in the request body is trusted beyond
 * the ids it names. Sign-up and reset emails are sent by Supabase Auth, not here.
 *
 * Secrets: RESEND_API_KEY (required). Optional: EMAIL_FROM, APP_URL, EMAIL_REPLY_TO,
 * EMAIL_PROVIDER, SMTP_*. SUPABASE_URL, SUPABASE_ANON_KEY and
 * SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
 */
import { providerFromEnv } from './providers/index.ts'
import { gateArguments, parseRequest, RequestError, statusForCode } from './request.ts'
import { render } from './templates/index.ts'
import type { EmailResponse, PreparedEmail } from './types.ts'

const env = (name: string): string | undefined => Deno.env.get(name) || undefined

/**
 * Resend's sandbox sender. It needs no domain, but Resend delivers from it only to
 * the address of the Resend account owner. Set EMAIL_FROM to an address on a
 * verified domain before emailing staff or customers.
 */
const DEFAULT_FROM = 'Isowo <onboarding@resend.dev>'
const DEFAULT_APP_URL = 'https://isowo-theta.vercel.app'

const CORS = {
  'Access-Control-Allow-Origin': env('CORS_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: EmailResponse, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

interface RpcError { message?: string; details?: string; code?: string }

/** Calls a database function through the API, as the given bearer. */
async function rpc<T>(name: string, args: Record<string, unknown>, bearer: string): Promise<T> {
  const response = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: env('SUPABASE_ANON_KEY') ?? '', Authorization: `Bearer ${bearer}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  if (!response.ok) {
    const error = (await response.json().catch(() => ({}))) as RpcError
    const code = error.details && /^[a-z_]+$/.test(error.details) ? error.details : response.status === 401 ? 'unauthenticated' : error.code === '42501' ? 'forbidden' : 'error'
    throw new RequestError(statusForCode(code), code, code === 'error' ? 'The email could not be prepared.' : error.message ?? 'The email could not be prepared.')
  }
  const text = await response.text()
  return (text ? JSON.parse(text) : null) as T
}

type GateAnswer = { send: false; reason: string } | { send: true; log_id: string; kind: PreparedEmail['kind']; to: string; to_name: string; data: PreparedEmail['data'] }

async function handle(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (request.method !== 'POST') return json({ error: { code: 'invalid', message: 'Use POST.' } }, 405)

  const token = (request.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token || token === env('SUPABASE_ANON_KEY')) return json({ error: { code: 'unauthenticated', message: 'Log in to continue.' } }, 401)

  const parsed = parseRequest(await request.json().catch(() => null))
  const answer = await rpc<GateAnswer>('prepare_email', { ...gateArguments(parsed) }, token)
  if (!answer.send) return json({ sent: false, reason: answer.reason })

  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  const finish = (status: 'sent' | 'failed', provider: string | null, messageId: string | null, error: string | null) =>
    rpc<null>('finish_email', { p_log_id: answer.log_id, p_status: status, p_provider: provider, p_provider_message_id: messageId, p_error: error }, serviceKey)
      .catch((problem) => console.error('send-email: could not record the outcome', problem))

  try {
    const provider = providerFromEnv(env)
    const from = env('EMAIL_FROM') ?? DEFAULT_FROM
    const appUrl = (env('APP_URL') ?? DEFAULT_APP_URL).replace(/\/+$/, '')
    const prepared = { kind: answer.kind, logId: answer.log_id, to: answer.to, toName: answer.to_name, data: answer.data } as PreparedEmail
    const rendered = render(prepared, appUrl)
    const result = await provider.send({
      from, to: answer.to, toName: answer.to_name || undefined, replyTo: env('EMAIL_REPLY_TO'),
      subject: rendered.subject, html: rendered.html, text: rendered.text, idempotencyKey: answer.log_id,
    })
    await finish('sent', provider.name, result.messageId, null)
    return json({ sent: true })
  } catch (problem) {
    const message = problem instanceof Error ? problem.message : String(problem)
    console.error('send-email: delivery failed', message)
    await finish('failed', env('EMAIL_PROVIDER') ?? 'resend', null, message)
    // The provider's own words stay in the log; the browser gets a plain line.
    return json({ error: { code: 'delivery_failed', message: 'The email could not be sent. Try again in a few minutes.' } }, 502)
  }
}

Deno.serve(async (request) => {
  try {
    return await handle(request)
  } catch (problem) {
    if (problem instanceof RequestError) return json({ error: { code: problem.code, message: problem.message } }, problem.status)
    console.error('send-email: unexpected error', problem)
    return json({ error: { code: 'error', message: 'Something went wrong. Please try again.' } }, 500)
  }
})
