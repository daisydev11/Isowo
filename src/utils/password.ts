export interface PasswordRule {
  id: 'length' | 'upper' | 'lower' | 'number' | 'special' | 'spaces'
  label: string
  error: string
  test: (value: string) => boolean
}

export const PASSWORD_RULES: PasswordRule[] = [
  { id: 'length', label: 'At least 8 characters', error: 'Password must be at least 8 characters', test: (v) => v.length >= 8 },
  { id: 'upper', label: 'One uppercase letter (A-Z)', error: 'Password must include an uppercase letter', test: (v) => /[A-Z]/.test(v) },
  { id: 'lower', label: 'One lowercase letter (a-z)', error: 'Password must include a lowercase letter', test: (v) => /[a-z]/.test(v) },
  { id: 'number', label: 'One number (0-9)', error: 'Password must include a number', test: (v) => /[0-9]/.test(v) },
  { id: 'special', label: 'One special character (e.g. @, #, $, %, etc.)', error: 'Password must include a special character', test: (v) => /[^A-Za-z0-9\s]/.test(v) },
  { id: 'spaces', label: 'No spaces', error: 'Password cannot contain spaces', test: (v) => v.length > 0 && !/\s/.test(v) },
]

export function firstPasswordError(value: string): string | null {
  const failed = PASSWORD_RULES.find((rule) => !rule.test(value))
  return failed ? failed.error : null
}

export function isStrongPassword(value: string): boolean {
  return PASSWORD_RULES.every((rule) => rule.test(value))
}
