/** One layout for every product email: table-based, inline styles, works in Gmail, Outlook and Apple Mail. */

const FONT = "'Instrument Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"

export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

export function money(value: number | string | null | undefined): string {
  const n = Number(value ?? 0)
  return `₦${n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function longDate(value: string | null | undefined, timeZone = 'Africa/Lagos'): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  // A plain date (yyyy-mm-dd) is a calendar day, not a moment: do not shift it.
  const plain = /^\d{4}-\d{2}-\d{2}$/.test(value)
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: plain ? 'UTC' : timeZone })
}

export function dateTime(value: string, timeZone = 'Africa/Lagos'): string {
  return new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone })
}

export const firstName = (fullName: string | null | undefined): string => (fullName ?? '').trim().split(/\s+/)[0] || 'there'

export const heading = (text: string): string =>
  `<h1 class="text" style="margin:0 0 12px 0;font-family:${FONT};font-size:24px;line-height:30px;font-weight:700;letter-spacing:-0.5px;color:#17112B;">${escapeHtml(text)}</h1>`

/** `html` is trusted markup built by a template; escape any data before passing it in. */
export const paragraph = (html: string, muted = false): string =>
  `<p class="${muted ? 'muted' : 'text'}" style="margin:0 0 16px 0;font-family:${FONT};font-size:${muted ? 14 : 16}px;line-height:24px;color:${muted ? '#6B6480' : '#2B2540'};">${html}</p>`

export const button = (label: string, href: string): string => `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 20px 0;">
  <tr><td align="center" bgcolor="#6D28D9" style="background-color:#6D28D9;border-radius:10px;">
    <a href="${escapeHtml(href)}" style="display:inline-block;padding:13px 26px;font-family:${FONT};font-size:16px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:10px;">${escapeHtml(label)}</a>
  </td></tr>
</table>`

export const rule = (): string =>
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="rule" style="border-top:1px solid #E6E1F2;font-size:0;line-height:0;padding-top:20px;">&nbsp;</td></tr></table>'

export interface Row { label: string; value: string; strong?: boolean }

/** Label on the left, figure on the right. Values are escaped here. */
export function rows(list: Row[]): string {
  const cells = list.map((row) => `
  <tr>
    <td class="${row.strong ? 'text' : 'muted'}" style="padding:7px 0;font-family:${FONT};font-size:15px;line-height:22px;color:${row.strong ? '#17112B' : '#6B6480'};${row.strong ? 'font-weight:700;border-top:1px solid #E6E1F2;' : ''}">${escapeHtml(row.label)}</td>
    <td class="text" align="right" style="padding:7px 0;font-family:${FONT};font-size:15px;line-height:22px;color:#17112B;white-space:nowrap;${row.strong ? 'font-weight:700;border-top:1px solid #E6E1F2;' : ''}">${escapeHtml(row.value)}</td>
  </tr>`).join('')
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px 0;">${cells}\n</table>`
}

export interface LayoutOptions {
  title: string
  /** The grey line mail apps show beside the subject. */
  preheader: string
  body: string
  /** Why this person got this email. */
  footer: string
}

export function layout({ title, preheader, body, footer }: LayoutOptions): string {
  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>${escapeHtml(title)}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;600;700&display=swap');
    body { margin: 0; padding: 0; background-color: #F5F3FA; }
    a { color: #6D28D9; }
    @media (prefers-color-scheme: dark) {
      body, .bg { background-color: #120D22 !important; }
      .card { background-color: #1C1533 !important; border-color: #2E2550 !important; }
      .text { color: #EDE9F7 !important; }
      .muted { color: #A79FBF !important; }
      .rule, .text, .muted { border-color: #2E2550 !important; }
      a { color: #B79CFF !important; }
    }
    @media only screen and (max-width: 620px) {
      .wrap { width: 100% !important; }
      .pad { padding-left: 20px !important; padding-right: 20px !important; }
    }
  </style>
</head>
<body class="bg" style="margin:0;padding:0;background-color:#F5F3FA;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}</div>
  <table role="presentation" class="bg" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F5F3FA;">
    <tr><td align="center" style="padding:32px 12px;">
      <table role="presentation" class="wrap" width="560" cellpadding="0" cellspacing="0" border="0" style="width:560px;max-width:560px;">
        <tr><td style="padding:0 4px 20px 4px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
            <td width="32" height="32" align="center" valign="middle" bgcolor="#6D28D9" style="width:32px;height:32px;background-color:#6D28D9;border-radius:9px;font-family:${FONT};font-size:17px;font-weight:700;color:#FFFFFF;">I</td>
            <td class="text" style="padding-left:10px;font-family:${FONT};font-size:21px;font-weight:700;letter-spacing:-0.5px;color:#17112B;">Isowo</td>
          </tr></table>
        </td></tr>
        <tr><td class="card pad" bgcolor="#FFFFFF" style="background-color:#FFFFFF;border:1px solid #E6E1F2;border-radius:14px;padding:32px 36px;">
${body}
        </td></tr>
        <tr><td class="muted pad" style="padding:20px 8px 0 8px;font-family:${FONT};font-size:12px;line-height:18px;color:#6B6480;">${escapeHtml(footer)}</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}
