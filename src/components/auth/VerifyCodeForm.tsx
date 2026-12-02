import { ArrowLeft, MailCheck } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { ServiceError } from '@/services'
import { errorMessage } from '@/utils/toast'
import { CODE_LENGTH, CodeInput } from './CodeInput'

/** Matches the wait Supabase Auth enforces between two emails to the same address. */
export const RESEND_WAIT_SECONDS = 60

export interface VerifyCodeFormProps {
  title: string
  email: string
  /** One line under the title, after "We sent a 6-digit code to <email>." */
  purpose: string
  submitLabel: string
  /** Resolves when the code is accepted; rejects with a message to show. */
  onVerify: (code: string) => Promise<void>
  onResend: () => Promise<void>
  changeLabel: string
  onChange: () => void
  /** Shown above the form, e.g. after being sent here from log in. */
  notice?: ReactNode
}

/** The emailed-code step shared by sign-up and password reset. */
export function VerifyCodeForm({ title, email, purpose, submitLabel, onVerify, onResend, changeLabel, onChange, notice }: VerifyCodeFormProps) {
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  /** The code was wrong or has run out: point the user at "Resend code". */
  const [expired, setExpired] = useState(false)
  const [checking, setChecking] = useState(false)
  const [resending, setResending] = useState(false)
  const [resent, setResent] = useState(false)
  const [wait, setWait] = useState(RESEND_WAIT_SECONDS)

  useEffect(() => {
    if (wait <= 0) return
    const timer = window.setTimeout(() => setWait((seconds) => seconds - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [wait])

  const verify = async (value: string) => {
    if (checking) return
    if (value.length < CODE_LENGTH) {
      setError(`Enter all ${CODE_LENGTH} digits of the code`)
      document.getElementById('verify-code')?.focus()
      return
    }
    setChecking(true)
    setError(null)
    try {
      await onVerify(value)
    } catch (caught) {
      setError(errorMessage(caught, 'We could not check that code. Please try again.'))
      setExpired(caught instanceof ServiceError && (caught.code === 'invalid_code' || caught.code === 'expired'))
      setCode('')
      setChecking(false)
      document.getElementById('verify-code')?.focus()
    }
  }

  const resend = async () => {
    setResending(true)
    setError(null)
    setExpired(false)
    try {
      await onResend()
      setResent(true)
      setCode('')
      setWait(RESEND_WAIT_SECONDS)
      document.getElementById('verify-code')?.focus()
    } catch (caught) {
      setError(errorMessage(caught, 'We could not send a new code. Please try again.'))
    } finally {
      setResending(false)
    }
  }

  return (
    <form noValidate className="mx-auto w-full max-w-[370px]" onSubmit={(event) => { event.preventDefault(); void verify(code) }}>
      <span className="mx-auto flex size-14 items-center justify-center rounded-xl bg-primary-soft text-primary"><MailCheck className="size-6" /></span>
      <h1 className="mt-5 text-center text-[28px] font-bold leading-9 tracking-[-0.8px]">{title}</h1>
      <p className="mt-2 text-center text-[15px] text-muted-foreground">
        We sent a 6-digit code to <strong className="break-all font-semibold text-foreground">{email}</strong>. {purpose}
      </p>
      {notice && <p role="status" className="mt-4 rounded-lg bg-primary-soft px-3.5 py-2.5 text-sm text-foreground">{notice}</p>}

      <div className="mt-6">
        <CodeInput id="verify-code" value={code} invalid={Boolean(error)} disabled={checking} describedBy={error ? 'verify-code-error' : undefined} onChange={(next) => { setCode(next); setError(null) }} onComplete={(full) => void verify(full)} />
        {error && <p id="verify-code-error" role="alert" className="mt-2 text-[13px] font-medium text-destructive dark:text-red-300">{error}</p>}
        {resent && !error && <p role="status" className="mt-2 text-[13px] font-medium text-success">A new code is on its way. The earlier one no longer works.</p>}
      </div>

      <Button type="submit" size="lg" className="mt-5 w-full" loading={checking} faded={code.length < CODE_LENGTH && !checking}>{submitLabel}</Button>

      <p className="mt-5 text-center text-sm text-muted-foreground" aria-live="polite">
        {expired ? 'Codes work for 60 minutes. ' : 'Nothing arrived? Check your spam folder. '}
        {wait > 0 ? (
          <span>You can ask for a new code in {wait} second{wait === 1 ? '' : 's'}.</span>
        ) : (
          <button type="button" disabled={resending} onClick={() => void resend()} className="font-semibold text-primary underline underline-offset-4 disabled:opacity-60">{resending ? 'Sending…' : 'Resend code'}</button>
        )}
      </p>
      <p className="mt-4 text-center">
        <button type="button" onClick={onChange} className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-primary hover:underline"><ArrowLeft className="size-4" /> {changeLabel}</button>
      </p>
    </form>
  )
}
