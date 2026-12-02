import { useCallback, useState } from 'react'
import { readJson, writeJson } from '@/utils/storage'

/** useState that remembers its value in browser storage when storage is available. */
export function useStoredState<T>(key: string, initial: T): [T, (next: T | ((previous: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => readJson<T>(key, initial))
  const update = useCallback(
    (next: T | ((previous: T) => T)) => {
      setValue((previous) => {
        const resolved = typeof next === 'function' ? (next as (p: T) => T)(previous) : next
        writeJson(key, resolved)
        return resolved
      })
    },
    [key],
  )
  return [value, update]
}
