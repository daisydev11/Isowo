import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { useStoredState } from './useStoredState'

interface MoneyMaskValue {
  /** True when the dashboard is hiding money figures behind dots. */
  hidden: boolean
  toggle: () => void
  setHidden: (hidden: boolean) => void
}

const MoneyMaskContext = createContext<MoneyMaskValue>({ hidden: false, toggle: () => undefined, setHidden: () => undefined })

/** Holds the dashboard Show/Hide choice. Figures start hidden, as in the reference. */
export function MoneyMaskProvider({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useStoredState<boolean>('isowo.moneyHidden', true)
  const value = useMemo(() => ({ hidden, setHidden, toggle: () => setHidden((h) => !h) }), [hidden, setHidden])
  return <MoneyMaskContext.Provider value={value}>{children}</MoneyMaskContext.Provider>
}

export const useMoneyMask = () => useContext(MoneyMaskContext)
