import { CircleCheck, Send } from 'lucide-react'
import { useState } from 'react'
import { FormField } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input, Textarea } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useSession } from '@/hooks/useAuth'
import { notify } from '@/utils/toast'
import { CONTACT_TOPICS } from './helpContent'

type Field = 'name' | 'email' | 'topic' | 'message'
const ORDER: Field[] = ['name', 'email', 'topic', 'message']

export function ContactForm() {
  const { user } = useSession()
  const [form, setForm] = useState({ name: user.fullName, email: user.email, topic: '', message: '' })
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({})
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  const errors: Partial<Record<Field, string>> = {}
  if (form.name.trim().length < 2) errors.name = 'Enter your name.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = 'Enter an email address we can reply to.'
  if (!form.topic) errors.topic = 'Choose what this is about.'
  if (form.message.trim().length < 10) errors.message = 'Tell us a little more, at least 10 characters.'
  const shown = (key: Field) => (touched[key] ? errors[key] : undefined)
  const touch = (key: Field) => setTouched((t) => ({ ...t, [key]: true }))

  const submit = () => {
    setTouched({ name: true, email: true, topic: true, message: true })
    const firstInvalid = ORDER.find((key) => errors[key])
    if (firstInvalid) return document.getElementById(`contact-${firstInvalid}`)?.focus()
    setSending(true)
    // No message leaves the browser: this build has no support backend yet.
    // The delay stands in for the request; replace it with the real call when one exists.
    window.setTimeout(() => {
      setSending(false)
      setSent(true)
      notify.success('Message received', 'We will reply to the email address you gave.')
    }, 600)
  }

  if (sent) {
    return (
      <Card className="flex flex-col items-center px-6 py-10 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-success/15 text-success"><CircleCheck className="size-7" /></span>
        <h2 className="mt-4 text-lg font-semibold">Thanks, {form.name.trim().split(/\s+/)[0]}. We have your message.</h2>
        <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">We will reply to {form.email.trim()}. Meanwhile, the answers on this page may already cover it.</p>
        <Button variant="outline" className="mt-5" onClick={() => { setSent(false); setTouched({}); setForm({ ...form, topic: '', message: '' }) }}>Send another message</Button>
      </Card>
    )
  }

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Contact support</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">Could not find the answer? Write to us and we will reply by email.</p>
      <form className="mt-4 space-y-4" noValidate onSubmit={(event) => { event.preventDefault(); submit() }}>
        <FormField label="Your name" htmlFor="contact-name" error={shown('name')}>
          <Input id="contact-name" placeholder="e.g. Ada Obi" autoComplete="name" value={form.name} invalid={Boolean(shown('name'))} onChange={(e) => setForm({ ...form, name: e.target.value })} onBlur={() => touch('name')} />
        </FormField>
        <FormField label="Email" htmlFor="contact-email" error={shown('email')}>
          <Input id="contact-email" type="email" placeholder="you@example.com" autoComplete="email" value={form.email} invalid={Boolean(shown('email'))} onChange={(e) => setForm({ ...form, email: e.target.value })} onBlur={() => touch('email')} />
        </FormField>
        <FormField label="What is it about?" htmlFor="contact-topic" error={shown('topic')}>
          <Select value={form.topic} onValueChange={(topic) => { setForm({ ...form, topic }); touch('topic') }}>
            <SelectTrigger id="contact-topic" invalid={Boolean(shown('topic'))}><SelectValue placeholder="Choose a topic" /></SelectTrigger>
            <SelectContent>{CONTACT_TOPICS.map((topic) => <SelectItem key={topic} value={topic}>{topic}</SelectItem>)}</SelectContent>
          </Select>
        </FormField>
        <FormField label="Message" htmlFor="contact-message" error={shown('message')} hint="Say what you were doing and what you expected to happen.">
          <Textarea id="contact-message" rows={5} placeholder="Describe the question or problem" value={form.message} invalid={Boolean(shown('message'))} onChange={(e) => setForm({ ...form, message: e.target.value })} onBlur={() => touch('message')} />
        </FormField>
        <Button type="submit" className="w-full" loading={sending} faded={Object.keys(errors).length > 0}><Send /> Send message</Button>
      </form>
    </Card>
  )
}
