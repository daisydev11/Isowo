import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react'
import * as api from '@/services'
import type { LoginIdentifier, SignUpInput } from '@/services'
import type { ID, SessionContext } from '@/types'
import { queryKeys } from './queryKeys'

interface AuthContextValue {
  /** The signed-in user, business and store; null when signed out. */
  session: SessionContext | null
  isLoading: boolean
  signUp: (input: SignUpInput) => Promise<SessionContext>
  login: (identifier: LoginIdentifier, password: string) => Promise<SessionContext>
  logout: () => Promise<void>
  switchStore: (storeId: ID) => Promise<void>
  switchBusiness: (businessId: ID) => Promise<void>
  /** Re-reads the session after business or store details change. */
  refresh: () => Promise<void>
  /** Opens the app with a session a sign-in step has just produced (code verified, invitation accepted). */
  adopt: (context: SessionContext | null) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient()
  const { data, isLoading } = useQuery({ queryKey: queryKeys.session, queryFn: api.getSessionContext, staleTime: Infinity })

  const adopt = useCallback(
    (context: SessionContext | null) => {
      // Everything cached belongs to the previous business or store.
      client.removeQueries({ predicate: (query) => query.queryKey[0] !== queryKeys.session[0] })
      client.setQueryData(queryKeys.session, context)
    },
    [client],
  )

  // The session can end without a click: a token that cannot be refreshed, or a log out in another tab.
  useEffect(() => api.onAuthEvent((event) => { if (event === 'signed_out') adopt(null) }), [adopt])

  const value = useMemo<AuthContextValue>(
    () => ({
      session: data ?? null,
      isLoading,
      adopt,
      signUp: async (input) => {
        const context = await api.signUp(input)
        adopt(context)
        return context
      },
      login: async (identifier, password) => {
        const context = await api.login(identifier, password)
        adopt(context)
        return context
      },
      logout: async () => {
        await api.logout()
        adopt(null)
      },
      switchStore: async (storeId) => adopt(await api.switchStore(storeId)),
      switchBusiness: async (businessId) => adopt(await api.switchBusiness(businessId)),
      refresh: async () => {
        await client.invalidateQueries({ queryKey: queryKeys.session })
      },
    }),
    [adopt, client, data, isLoading],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}

/** For pages behind the route guard, where a session always exists. */
export function useSession(): SessionContext {
  const { session } = useAuth()
  if (!session) throw new Error('useSession must be used on a signed-in page')
  return session
}
