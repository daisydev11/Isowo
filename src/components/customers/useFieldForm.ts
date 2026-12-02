import { useCallback, useState } from 'react'

export type FieldValidators<T> = Partial<Record<keyof T, (value: string, all: T) => string | null>>

/**
 * Small form helper for the slide-over forms: holds string values, validates a
 * field when the user leaves it and again on submit, and moves focus to the
 * first invalid field. Input ids are `${idPrefix}-${key}`.
 */
export function useFieldForm<T extends Record<string, string>>(idPrefix: string, initial: T, validators: FieldValidators<T>) {
  const [values, setValues] = useState<T>(initial)
  const [errors, setErrors] = useState<Partial<Record<keyof T, string | null>>>({})

  const check = useCallback((key: keyof T, all: T) => validators[key]?.(all[key], all) ?? null, [validators])

  const set = (key: keyof T, value: string) => {
    const next = { ...values, [key]: value }
    setValues(next)
    if (errors[key]) setErrors((current) => ({ ...current, [key]: check(key, next) }))
  }

  const touch = (key: keyof T) => setErrors((current) => ({ ...current, [key]: check(key, values) }))

  /** Returns true when every field passes. Otherwise shows the errors and focuses the first bad field. */
  const validateAll = (): boolean => {
    const next: Partial<Record<keyof T, string | null>> = {}
    let firstBad: keyof T | null = null
    for (const key of Object.keys(values) as (keyof T)[]) {
      next[key] = check(key, values)
      if (next[key] && firstBad === null) firstBad = key
    }
    setErrors(next)
    if (firstBad !== null) document.getElementById(`${idPrefix}-${String(firstBad)}`)?.focus()
    return firstBad === null
  }

  const reset = useCallback((next: T) => {
    setValues(next)
    setErrors({})
  }, [])

  /** Props for an Input or Textarea. */
  const field = (key: keyof T) => ({
    id: `${idPrefix}-${String(key)}`,
    value: values[key],
    invalid: Boolean(errors[key]),
    'aria-describedby': errors[key] ? `${idPrefix}-${String(key)}-error` : undefined,
    onChange: (event: { target: { value: string } }) => set(key, event.target.value),
    onBlur: () => touch(key),
  })

  const hasErrors = (Object.keys(values) as (keyof T)[]).some((key) => check(key, values))

  return { values, errors, set, touch, validateAll, reset, field, hasErrors, id: (key: keyof T) => `${idPrefix}-${String(key)}` }
}

export const rules = {
  required: (label: string) => (value: string) => (value.trim() ? null : `Enter ${label}.`),
  email: (value: string) => (!value.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? null : 'Enter a valid email address, like name@example.com.'),
  phone: (value: string) => (!value.trim() || /^\+?[\d\s()-]{7,20}$/.test(value.trim()) ? null : 'Enter a valid phone number, digits only.'),
  amount: (value: string) => (!value.trim() || (Number.isFinite(Number(value)) && Number(value) >= 0) ? null : 'Enter an amount of 0 or more.'),
}

/** Empty strings become undefined so optional fields are stored clean. */
export const optional = (value: string): string | undefined => value.trim() || undefined
