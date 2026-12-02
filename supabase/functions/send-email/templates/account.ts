/** Emails about a person's own account: welcome, staff invitation, password changed. */
import { button, dateTime, escapeHtml, firstName, heading, layout, longDate, paragraph, rule } from '../layout.ts'
import type { PasswordChangedData, RenderedEmail, StaffInviteData, WelcomeData } from '../types.ts'

const ROLE_LABELS: Record<string, string> = { owner: 'Owner', manager: 'Manager', cashier: 'Cashier', staff: 'Staff' }

export function welcome(data: WelcomeData, appUrl: string): RenderedEmail {
  const name = firstName(data.full_name)
  const trial = data.trial_ends_at ? `Every tool is open to you until ${longDate(data.trial_ends_at)}.` : 'Every tool is open to you during your trial.'
  const steps = ['Add the items you sell in Inventory.', 'Ring up your first sale in New Sale.', 'Save a customer so you can see who buys most and who owes you.']
  return {
    subject: `Welcome to Isowo, ${name}`,
    html: layout({
      title: 'Welcome to Isowo',
      preheader: `${data.business_name} is set up. Here is where to start.`,
      body: [
        heading(`Welcome, ${name}`),
        paragraph(`<strong>${escapeHtml(data.business_name)}</strong> is set up, with its first store and you as the owner. ${escapeHtml(trial)}`),
        paragraph('Three things to do first:'),
        `<ol class="text" style="margin:0 0 20px 0;padding-left:22px;font-family:inherit;font-size:16px;line-height:26px;color:#2B2540;">${steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>`,
        button('Open your dashboard', `${appUrl}/app/dashboard`),
        rule(),
        paragraph('Stuck on anything? Open Help inside Isowo and send us a message.', true),
      ].join('\n'),
      footer: `You are receiving this because you created ${data.business_name} on Isowo.`,
    }),
    text: [
      `Welcome, ${name}`, '',
      `${data.business_name} is set up, with its first store and you as the owner. ${trial}`, '',
      'Three things to do first:', ...steps.map((s, i) => `${i + 1}. ${s}`), '',
      `Open your dashboard: ${appUrl}/app/dashboard`, '',
      'Stuck on anything? Open Help inside Isowo and send us a message.',
    ].join('\n'),
  }
}

export function staffInvite(data: StaffInviteData, appUrl: string): RenderedEmail {
  const role = ROLE_LABELS[data.role] ?? data.role
  const link = `${appUrl}/auth/signup?invite=1&email=${encodeURIComponent(data.email)}`
  const by = data.invited_by ? `${data.invited_by} has` : 'You have been'
  const lead = data.invited_by ? `${by} added you to ${data.business_name} on Isowo as ${role}.` : `You have been added to ${data.business_name} on Isowo as ${role}.`
  return {
    subject: `Join ${data.business_name} on Isowo`,
    html: layout({
      title: `Join ${data.business_name} on Isowo`,
      preheader: `${data.business_name} has added you to its team as ${role}.`,
      body: [
        heading(`Join ${data.business_name}`),
        paragraph(`Hello ${escapeHtml(firstName(data.staff_name))}. ${escapeHtml(lead)}`),
        paragraph(`To get your own login, create an account with this email address (<strong>${escapeHtml(data.email)}</strong>). We will send a 6-digit code to confirm it, then ask you to accept the invitation.`),
        button('Create your login', link),
        paragraph(`Already have an Isowo account with this email? <a href="${escapeHtml(`${appUrl}/auth/login`)}">Log in</a> and the invitation will be waiting.`, true),
        rule(),
        paragraph('If you do not know this business, ignore this email. Nothing happens unless you accept.', true),
      ].join('\n'),
      footer: `You are receiving this because ${data.business_name} entered this address when adding a staff member.`,
    }),
    text: [
      `Join ${data.business_name}`, '',
      `Hello ${firstName(data.staff_name)}. ${lead}`, '',
      `To get your own login, create an account with this email address (${data.email}). We will send a 6-digit code to confirm it, then ask you to accept the invitation.`, '',
      `Create your login: ${link}`, '',
      `Already have an Isowo account with this email? Log in at ${appUrl}/auth/login and the invitation will be waiting.`, '',
      'If you do not know this business, ignore this email. Nothing happens unless you accept.',
    ].join('\n'),
  }
}

export function passwordChanged(data: PasswordChangedData, appUrl: string): RenderedEmail {
  const when = dateTime(data.changed_at)
  return {
    subject: 'Your Isowo password was changed',
    html: layout({
      title: 'Your Isowo password was changed',
      preheader: `Your password was changed on ${when}.`,
      body: [
        heading('Your password was changed'),
        paragraph(`Hello ${escapeHtml(firstName(data.full_name))}. The password for your Isowo login was changed on <strong>${escapeHtml(when)}</strong> (Lagos time).`),
        paragraph('If that was you, there is nothing more to do.'),
        paragraph('If it was not you, reset your password now and tell the owner of your business.'),
        button('Reset my password', `${appUrl}/auth/forgot-password`),
      ].join('\n'),
      footer: 'You are receiving this because the password on your Isowo account changed. This notice cannot be switched off.',
    }),
    text: [
      'Your password was changed', '',
      `Hello ${firstName(data.full_name)}. The password for your Isowo login was changed on ${when} (Lagos time).`, '',
      'If that was you, there is nothing more to do.',
      `If it was not you, reset your password now at ${appUrl}/auth/forgot-password and tell the owner of your business.`,
    ].join('\n'),
  }
}
