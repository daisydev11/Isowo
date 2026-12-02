import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'
import * as authService from '@/services/auth.service'
import type { LoginIdentifier, SignUpInput } from '@/services/auth.service'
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
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient()
  const { data, isLoading } = useQuery({ queryKey: queryKeys.session, queryFn: authService.getSessionContext, staleTime: Infinity })

  const adopt = useCallback(
    (context: SessionContext | null) => {
      // Everything cached belongs to the previous business or store.
      client.removeQueries({ predicate: (query) => query.queryKey[0] !== queryKeys.session[0] })
      client.setQueryData(queryKeys.session, context)
    },
    [client],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      session: data ?? null,
      isLoading,
      signUp: async (input) => {
        const context = await authService.signUp(input)
        adopt(context)
        return context
      },
      login: async (identifier, password) => {
        const context = await authService.login(identifier, password)
        adopt(context)
        return context
      },
      logout: async () => {
        await authService.logout()
        adopt(null)
      },
      switchStore: async (storeId) => adopt(await authService.switchStore(storeId)),
      switchBusiness: async (businessId) => adopt(await authService.switchBusiness(businessId)),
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
