import { readStorage, removeStorage, writeStorage } from '@/utils/storage'

/**
 * The email a code was sent to, kept so the code screen survives a reload.
 * Only the address is stored, never a password or a code.
 */
const KEY = 'isowo.pendingEmail'

export const rememberPendingEmail = (email: string): void => writeStorage(KEY, email)
export const recallPendingEmail = (): string | null => readStorage(KEY)
export const forgetPendingEmail = (): void => removeStorage(KEY)
