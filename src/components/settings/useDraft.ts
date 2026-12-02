import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

export interface Draft<T> {
  draft: T
  /** Merges a partial change into the draft. */
  patch: (change: Partial<T>) => void
  set: (next: T) => void
  dirty: boolean
  reset: () => void
}

/**
 * A local, editable copy of saved data. It follows the saved value until the
 * user changes something, and snaps back to it after a save or a discard.
 */
export function useDraft<T>(saved: T): Draft<T> {
  const savedKey = JSON.stringify(saved)
  const [draft, setDraft] = useState<T>(saved)
  const latest = useRef(saved)
  latest.current = saved
  useEffect(() => { setDraft(latest.current) }, [savedKey])
  const patch = useCallback((change: Partial<T>) => setDraft((current) => ({ ...current, ...change })), [])
  const reset = useCallback(() => setDraft(latest.current), [])
  const dirty = useMemo(() => JSON.stringify(draft) !== savedKey, [draft, savedKey])
  return { draft, patch, set: setDraft, dirty, reset }
}

export type Rules<T> = { [K in keyof T & string]?: (values: T) => string | null }

/** Field errors shown after blur and on submit. Inputs must use the id `${idPrefix}-${field}`. */
export function useValidation<T>(values: T, rules: Rules<T>, idPrefix: string) {
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set())
  const [submitted, setSubmitted] = useState(false)
  const keys = Object.keys(rules) as (keyof T & string)[]
  const errorOf = (key: keyof T & string): string | null => rules[key]?.(values) ?? null
  return {
    id: (key: keyof T & string) => `${idPrefix}-${key}`,
    error: (key: keyof T & string) => (submitted || touched.has(key) ? errorOf(key) : null),
    blur: (key: keyof T & string) => () => setTouched((current) => new Set(current).add(key)),
    /** Call on submit: shows every error and moves focus to the first invalid field. */
    check: (): boolean => {
      setSubmitted(true)
      const first = keys.find((key) => errorOf(key))
      if (!first) return true
      document.getElementById(`${idPrefix}-${first}`)?.focus()
      return false
    },
    reset: () => { setTouched(new Set()); setSubmitted(false) },
  }
}

/** Reads a number input: empty or invalid text becomes 0, never NaN. */
export function toNumber(text: string): number {
  const value = Number(text)
  return Number.isFinite(value) ? value : 0
}
