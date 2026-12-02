import { useEffect, useRef } from 'react'

export interface Shortcut {
  /** KeyboardEvent.code, e.g. "KeyD". Codes stay stable when ⌥ changes the typed character. */
  code: string
  alt?: boolean
  /** ⌘ on macOS, Ctrl elsewhere. */
  mod?: boolean
  handler: () => void
}

/** Registers global keyboard shortcuts for as long as the calling component is mounted. */
export function useShortcuts(shortcuts: Shortcut[]): void {
  const latest = useRef(shortcuts)
  latest.current = shortcuts
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      for (const shortcut of latest.current) {
        const mod = event.metaKey || event.ctrlKey
        if (event.code !== shortcut.code) continue
        if (Boolean(shortcut.alt) !== event.altKey) continue
        if (Boolean(shortcut.mod) !== mod) continue
        event.preventDefault()
        shortcut.handler()
        return
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
