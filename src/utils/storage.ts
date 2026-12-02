/**
 * Safe wrappers around localStorage. The app must keep working when storage is
 * blocked (private windows, sandboxed previews), so every call falls back to an
 * in-memory map for the life of the tab.
 */
const memory = new Map<string, string>()

export function readStorage(key: string): string | null {
  try {
    const value = window.localStorage.getItem(key)
    if (value !== null) return value
  } catch {
    /* storage unavailable: fall through to memory */
  }
  return memory.get(key) ?? null
}

export function writeStorage(key: string, value: string): void {
  memory.set(key, value)
  try {
    window.localStorage.setItem(key, value)
  } catch {
    /* storage unavailable: memory copy is enough */
  }
}

export function removeStorage(key: string): void {
  memory.delete(key)
  try {
    window.localStorage.removeItem(key)
  } catch {
    /* ignore */
  }
}

export function readJson<T>(key: string, fallback: T): T {
  const raw = readStorage(key)
  if (raw === null) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function writeJson<T>(key: string, value: T): void {
  try {
    writeStorage(key, JSON.stringify(value))
  } catch {
    /* unserialisable value: ignore */
  }
}
