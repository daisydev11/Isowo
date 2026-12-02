import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react'
import { useMediaQuery } from './useMediaQuery'
import { useStoredState } from './useStoredState'

export type ThemePreference = 'system' | 'light' | 'dark'

interface ThemeContextValue {
  preference: ThemePreference
  /** What is on screen right now. */
  resolved: 'light' | 'dark'
  setPreference: (preference: ThemePreference) => void
  /** Flips between light and dark. */
  toggle: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setStored] = useStoredState<ThemePreference>('isowo.theme', 'system')
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)')
  const resolved: 'light' | 'dark' = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolved === 'dark')
    document.documentElement.style.colorScheme = resolved
  }, [resolved])

  const setPreference = useCallback(
    (next: ThemePreference) => {
      // Cross-fade colours for 300ms, then drop the class so normal transitions return.
      const root = document.documentElement
      root.classList.add('theme-fade')
      window.setTimeout(() => root.classList.remove('theme-fade'), 320)
      setStored(next)
    },
    [setStored],
  )

  const value = useMemo<ThemeContextValue>(
    () => ({ preference, resolved, setPreference, toggle: () => setPreference(resolved === 'dark' ? 'light' : 'dark') }),
    [preference, resolved, setPreference],
  )
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme must be used inside ThemeProvider')
  return value
}
