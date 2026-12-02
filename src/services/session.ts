import type { Session } from '@/types'
import { readJson, removeStorage, writeJson } from '@/utils/storage'
import { ServiceError } from './db'

const SESSION_KEY = 'isowo.session'

export function getSession(): Session | null {
  return readJson<Session | null>(SESSION_KEY, null)
}

export function setSession(session: Session): void {
  writeJson(SESSION_KEY, session)
}

export function clearSession(): void {
  removeStorage(SESSION_KEY)
}

/** Every signed-in service call starts here, the way an API would read the auth token. */
export function requireSession(): Session {
  const session = getSession()
  if (!session) throw new ServiceError('You are signed out. Log in to continue.', 'unauthenticated')
  return session
}
