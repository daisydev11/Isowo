/**
 * A small SMTP sender with no dependencies. Production uses Resend; this is for
 * local testing against a mail catcher (EMAIL_PROVIDER=smtp) and as a fallback
 * for any provider that offers SMTP. Supports STARTTLS, implicit TLS and AUTH LOGIN.
 */
import { ProviderError, type EmailProvider, type OutgoingEmail, type SendResult } from './types.ts'

export interface SmtpConfig { host: string; port: number; user?: string; pass?: string; secure: boolean }

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function base64(text: string): string {
  let binary = ''
  for (const byte of encoder.encode(text)) binary += String.fromCharCode(byte)
  return btoa(binary)
}

const wrapped = (text: string): string => (base64(text).match(/.{1,76}/g) ?? []).join('\r\n')
const header = (text: string): string => (/^[\x20-\x7E]*$/.test(text) ? text : `=?UTF-8?B?${base64(text)}?=`)
const bare = (from: string): string => from.match(/<([^>]+)>/)?.[1] ?? from.trim()

export function buildMessage(email: OutgoingEmail, messageId: string): string {
  const boundary = `isowo-${crypto.randomUUID()}`
  const fromName = email.from.includes('<') ? email.from.slice(0, email.from.indexOf('<')).trim().replace(/^"|"$/g, '') : ''
  return [
    `From: ${fromName ? `${header(fromName)} <${bare(email.from)}>` : bare(email.from)}`,
    `To: ${email.toName ? `${header(email.toName.replace(/[<>"\r\n]/g, ''))} <${email.to}>` : email.to}`,
    ...(email.replyTo ? [`Reply-To: ${email.replyTo}`] : []),
    `Subject: ${header(email.subject)}`,
    `Message-ID: ${messageId}`,
    `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`, 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '', wrapped(email.text),
    `--${boundary}`, 'Content-Type: text/html; charset=utf-8', 'Content-Transfer-Encoding: base64', '', wrapped(email.html),
    `--${boundary}--`, '',
  ].join('\r\n')
}

class Session {
  private buffer = ''
  constructor(private conn: Deno.Conn) {}

  /** Reads one full reply (possibly several lines) and checks its code. */
  async expect(code: number): Promise<string> {
    const chunk = new Uint8Array(4096)
    for (;;) {
      const lines = this.buffer.split('\r\n')
      const last = lines.findIndex((line) => /^\d{3} /.test(line))
      if (last >= 0) {
        const reply = lines.slice(0, last + 1).join('\n')
        this.buffer = lines.slice(last + 1).join('\r\n')
        if (!reply.split('\n')[last].startsWith(String(code))) throw new ProviderError(`SMTP server said: ${reply}`)
        return reply
      }
      const read = await this.conn.read(chunk)
      if (read === null) throw new ProviderError('SMTP server closed the connection.')
      this.buffer += decoder.decode(chunk.subarray(0, read))
    }
  }

  async command(line: string, code: number): Promise<string> {
    await this.conn.write(encoder.encode(`${line}\r\n`))
    return this.expect(code)
  }

  upgrade(conn: Deno.Conn): void { this.conn = conn; this.buffer = '' }
  close(): void { try { this.conn.close() } catch { /* already closed */ } }
}

export function smtpProvider(config: SmtpConfig): EmailProvider {
  return {
    name: 'smtp',
    async send(email: OutgoingEmail): Promise<SendResult> {
      const domain = bare(email.from).split('@')[1] ?? 'localhost'
      const messageId = `<${crypto.randomUUID()}@${domain}>`
      let conn: Deno.Conn = config.secure
        ? await Deno.connectTls({ hostname: config.host, port: config.port })
        : await Deno.connect({ hostname: config.host, port: config.port })
      const session = new Session(conn)
      try {
        await session.expect(220)
        let hello = await session.command(`EHLO ${domain}`, 250)
        if (!config.secure && /STARTTLS/i.test(hello)) {
          await session.command('STARTTLS', 220)
          conn = await Deno.startTls(conn as Deno.TcpConn, { hostname: config.host })
          session.upgrade(conn)
          hello = await session.command(`EHLO ${domain}`, 250)
        }
        if (config.user && config.pass) {
          await session.command('AUTH LOGIN', 334)
          await session.command(base64(config.user), 334)
          await session.command(base64(config.pass), 235)
        }
        await session.command(`MAIL FROM:<${bare(email.from)}>`, 250)
        await session.command(`RCPT TO:<${email.to}>`, 250)
        await session.command('DATA', 354)
        // A line holding only "." would end the message early: double it.
        await session.command(`${buildMessage(email, messageId).replace(/\r\n\./g, '\r\n..')}\r\n.`, 250)
        await session.command('QUIT', 221).catch(() => '')
        return { messageId }
      } finally {
        session.close()
      }
    },
  }
}
