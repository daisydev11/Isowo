import type { BusinessSetup } from '@/types'
import { firstPasswordError } from '@/utils/password'
import type { PolicyKey } from './PolicyChecks'

export interface SignUpValues {
  fullName: string
  businessName: string
  email: string
  dialCode: string
  phone: string
  address: string
  password: string
  confirm: string
  setup: BusinessSetup | null
  referralCode: string
  policies: Record<PolicyKey, boolean>
}

export type SignUpField = 'fullName' | 'businessName' | 'email' | 'phone' | 'password' | 'confirm' | 'setup' | 'policies'
export type SignUpErrors = Partial<Record<SignUpField, string>>

/** Order matters: a failed submit focuses the first of these that has an error. */
export const FIELD_ORDER: SignUpField[] = ['fullName', 'businessName', 'email', 'phone', 'password', 'confirm', 'setup', 'policies']

/** DOM id to focus for each field. */
export const FIELD_IDS: Record<SignUpField, string> = {
  fullName: 'signup-name',
  businessName: 'signup-business',
  email: 'signup-email',
  phone: 'signup-phone',
  password: 'signup-password',
  confirm: 'signup-confirm',
  setup: 'signup-setup',
  policies: 'policy-terms',
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const EMPTY_VALUES: SignUpValues = {
  fullName: '', businessName: '', email: '', dialCode: '+234', phone: '', address: '', password: '', confirm: '', setup: null, referralCode: '',
  policies: { terms: false, privacy: false, dataUsage: false },
}

/** `invited` is true for someone joining a business that added them: they are not asked about a business of their own. */
export function validateField(field: SignUpField, v: SignUpValues, invited = false): string | undefined {
  if (invited && (field === 'businessName' || field === 'setup')) return undefined
  switch (field) {
    case 'fullName':
      return v.fullName.trim().length < 2 ? 'Enter your full name' : undefined
    case 'businessName':
      return v.businessName.trim().length < 2 ? 'Enter your business name' : undefined
    case 'email':
      if (!v.email.trim()) return 'Enter your email address'
      return EMAIL_PATTERN.test(v.email.trim()) ? undefined : 'Enter a valid email address, like you@example.com'
    case 'phone': {
      const digits = v.phone.replace(/\D/g, '')
      return v.phone.trim() && (digits.length < 7 || digits.length > 15) ? 'Enter a valid phone number, or leave it blank' : undefined
    }
    case 'password':
      return firstPasswordError(v.password) ?? undefined
    case 'confirm':
      if (!v.confirm) return 'Confirm your password'
      return v.confirm === v.password ? undefined : 'Passwords do not match'
    case 'setup':
      return v.setup ? undefined : 'Choose how your business is set up'
    case 'policies':
      return Object.values(v.policies).every(Boolean) ? undefined : 'Tick all three boxes to continue'
  }
}

export function validateAll(values: SignUpValues, invited = false): SignUpErrors {
  const errors: SignUpErrors = {}
  for (const field of FIELD_ORDER) {
    const message = validateField(field, values, invited)
    if (message) errors[field] = message
  }
  return errors
}
