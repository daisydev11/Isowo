import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { FormField } from '@/components/shared/FormField'
import { Button } from '@/components/ui/button'
import { Input, PasswordInput } from '@/components/ui/input'
import { useAuth } from '@/hooks/useAuth'
import { paths } from '@/navigation/paths'
import { capabilities, startSignUp } from '@/services'
import { firstName } from '@/utils/format'
import { errorMessage, notify } from '@/utils/toast'
import { DialCodeSelect } from './DialCodeSelect'
import { rememberPendingEmail } from './pendingEmail'
import { PasswordRulesPanel } from './PasswordRulesPanel'
import { PolicyChecks } from './PolicyChecks'
import { SetupCards } from './SetupCards'
import { EMPTY_VALUES, FIELD_IDS, FIELD_ORDER, validateAll, validateField, type SignUpErrors, type SignUpField, type SignUpValues } from './signupValidation'

export function SignUpForm() {
  const { adopt } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const returned = (useLocation().state as { email?: string } | null)?.email
  // An invitation email links here with ?invite=1&email=...: no business details are asked for.
  const invited = capabilities.email && params.get('invite') === '1'
  const [values, setValues] = useState<SignUpValues>(() => ({ ...EMPTY_VALUES, email: params.get('email') ?? returned ?? '' }))
  const [errors, setErrors] = useState<SignUpErrors>({})
  const [submitting, setSubmitting] = useState(false)

  const set = <K extends keyof SignUpValues>(key: K, value: SignUpValues[K]) => {
    const next = { ...values, [key]: value }
    setValues(next)
    // Once a field has shown an error, re-check it on every change so the message clears promptly.
    setErrors((current) => {
      const field = key as SignUpField
      const updated = { ...current }
      if (field in current) updated[field] = validateField(field, next, invited)
      if (key === 'password' && current.confirm !== undefined) updated.confirm = validateField('confirm', next, invited)
      return updated
    })
  }
  const blur = (field: SignUpField) => () => setErrors((current) => ({ ...current, [field]: validateField(field, values, invited) }))

  // The password message appears as soon as the user types, not only after leaving the field.
  const passwordError = values.password ? validateField('password', values, invited) : errors.password
  const valid = Object.keys(validateAll(values, invited)).length === 0

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const found = validateAll(values, invited)
    setErrors(found)
    const firstInvalid = FIELD_ORDER.find((field) => found[field])
    if (firstInvalid) {
      document.getElementById(FIELD_IDS[firstInvalid])?.focus()
      return
    }
    setSubmitting(true)
    try {
      const started = await startSignUp({
        fullName: values.fullName, businessName: invited ? '' : values.businessName, email: values.email, dialCode: values.dialCode,
        phone: values.phone.trim() || undefined, address: values.address.trim() || undefined, password: values.password,
        setup: values.setup ?? 'solo', referralCode: values.referralCode.trim() || undefined, invited,
      })
      if (started.context) {
        // No code needed (email confirmation is off for this project).
        adopt(started.context)
        navigate(paths.dashboard, { replace: true })
        notify.success('Account created!', `Welcome to Isowo, ${firstName(started.context.user.fullName)}.`)
        return
      }
      rememberPendingEmail(started.email)
      navigate(paths.verifyEmail, { state: { email: started.email } })
    } catch (error) {
      notify.error('Account not created', errorMessage(error))
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mx-auto w-full max-w-[600px]">
      <h1 className="text-center text-[28px] font-bold leading-9 tracking-[-0.8px]">{invited ? 'Create your login' : 'Create your account'}</h1>
      <p className="mt-2 text-center text-[15px] text-muted-foreground">{invited ? 'Use the email address your invitation was sent to. You will accept the invitation on the next screens.' : 'Tell us about your business and you can start selling today.'}</p>

      <div className="mt-7 grid grid-cols-1 gap-x-5 gap-y-5 sm:grid-cols-2">
        <FormField label="Your Full Name" htmlFor={FIELD_IDS.fullName} error={errors.fullName}>
          <Input id={FIELD_IDS.fullName} fieldSize="lg" autoComplete="name" placeholder="e.g. Amaka Johnson" value={values.fullName} invalid={Boolean(errors.fullName)} onChange={(e) => set('fullName', e.target.value)} onBlur={blur('fullName')} />
        </FormField>
        {!invited && (
          <FormField label="Business Name" htmlFor={FIELD_IDS.businessName} error={errors.businessName}>
            <Input id={FIELD_IDS.businessName} fieldSize="lg" autoComplete="organization" placeholder="Your Business Name" value={values.businessName} invalid={Boolean(errors.businessName)} onChange={(e) => set('businessName', e.target.value)} onBlur={blur('businessName')} />
          </FormField>
        )}
        <FormField label="Email" htmlFor={FIELD_IDS.email} error={errors.email}>
          <Input id={FIELD_IDS.email} fieldSize="lg" type="email" autoComplete="email" placeholder="you@example.com" value={values.email} invalid={Boolean(errors.email)} onChange={(e) => set('email', e.target.value)} onBlur={blur('email')} />
        </FormField>
        <div className="grid grid-cols-[104px_1fr] gap-2">
          <FormField label="Code" htmlFor="signup-dial">
            <DialCodeSelect id="signup-dial" value={values.dialCode} onChange={(code) => set('dialCode', code)} />
          </FormField>
          <FormField label="Phone (Optional)" htmlFor={FIELD_IDS.phone} error={errors.phone}>
            <Input id={FIELD_IDS.phone} fieldSize="lg" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="Phone number" value={values.phone} invalid={Boolean(errors.phone)} onChange={(e) => set('phone', e.target.value)} onBlur={blur('phone')} />
          </FormField>
        </div>
        {!invited && (
          <FormField label="Business Address (Optional)" htmlFor="signup-address" className="sm:col-span-2">
            <Input id="signup-address" fieldSize="lg" autoComplete="street-address" placeholder="123 Business Street" value={values.address} onChange={(e) => set('address', e.target.value)} />
          </FormField>
        )}
        <FormField label="Password" htmlFor={FIELD_IDS.password} error={passwordError}>
          <PasswordInput id={FIELD_IDS.password} fieldSize="lg" autoComplete="new-password" placeholder="Create a strong password" value={values.password} invalid={Boolean(passwordError)} onChange={(e) => set('password', e.target.value)} onBlur={blur('password')} />
        </FormField>
        <FormField label="Confirm Password" htmlFor={FIELD_IDS.confirm} error={errors.confirm}>
          <PasswordInput id={FIELD_IDS.confirm} fieldSize="lg" autoComplete="new-password" placeholder="Confirm your password" value={values.confirm} invalid={Boolean(errors.confirm)} onChange={(e) => set('confirm', e.target.value)} onBlur={blur('confirm')} />
        </FormField>
        {values.password.length > 0 && (
          <div className="sm:col-span-2"><PasswordRulesPanel password={values.password} confirm={values.confirm} /></div>
        )}
        {!invited && (
          <>
            <div className="sm:col-span-2">
              <p className="mb-2 text-sm font-semibold">How is your business set up?</p>
              <SetupCards firstId={FIELD_IDS.setup} value={values.setup} invalid={Boolean(errors.setup)} onChange={(setup) => set('setup', setup)} />
              {errors.setup && <p role="alert" className="mt-1.5 text-[13px] font-medium text-destructive dark:text-red-300">{errors.setup}</p>}
            </div>
            <FormField label="Referral code (optional)" htmlFor="signup-referral" className="sm:col-span-2">
              <Input id="signup-referral" fieldSize="lg" autoCapitalize="characters" placeholder="E.G. TOLU-LAGOS" className="uppercase" value={values.referralCode} onChange={(e) => set('referralCode', e.target.value.toUpperCase())} />
            </FormField>
          </>
        )}
      </div>

      <div className="mt-6">
        <PolicyChecks value={values.policies} error={errors.policies} onChange={(key, checked) => set('policies', { ...values.policies, [key]: checked })} />
      </div>
      <Button type="submit" size="lg" className="mt-6 w-full" loading={submitting} faded={!valid && !submitting}>{invited ? 'Create Login' : 'Create Account'}</Button>
      <p className="mt-5 text-center text-[15px] text-muted-foreground">
        Already have an account? <Link to={paths.login} className="font-semibold text-primary underline underline-offset-4">Log in</Link>
      </p>
    </form>
  )
}
