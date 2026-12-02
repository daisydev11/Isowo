import { ServiceError } from '../errors'
import { toServiceError } from './core'

export const LOGIN_FAILED_MESSAGE = 'Those details did not match an account. Check them and try again.'

interface AuthErrorLike { code?: string; message?: string; status?: number }

/** Messages for the errors Supabase Auth returns. Anything unknown becomes one plain line. */
export function authError(error: unknown, fallback = 'Something went wrong. Please try again.'): ServiceError {
  const e = (error ?? {}) as AuthErrorLike
  switch (e.code) {
    case 'invalid_credentials': return new ServiceError(LOGIN_FAILED_MESSAGE, 'invalid_credentials')
    case 'email_not_confirmed': return new ServiceError('Confirm your email address to finish signing up. We have sent you a new code.', 'email_not_confirmed')
    case 'user_already_exists':
    case 'email_exists': return new ServiceError('We could not create that account. Try logging in instead.', 'conflict')
    case 'weak_password': return new ServiceError('That password is too easy to guess. Use at least 8 characters with upper and lower case letters, a number and a symbol.', 'invalid')
    case 'same_password': return new ServiceError('Choose a password you are not using now.', 'invalid')
    case 'otp_expired': return new ServiceError('That code is not right or has run out. Check it, or ask for a new one.', 'invalid_code')
    case 'over_email_send_rate_limit': return new ServiceError('We have just sent you an email. Wait a minute before asking for another.', 'rate_limited')
    case 'over_request_rate_limit': return new ServiceError('Too many tries in a short time. Wait a few minutes and try again.', 'rate_limited')
    case 'signup_disabled': return new ServiceError('New accounts cannot be created right now.', 'forbidden')
    case 'email_address_invalid': return new ServiceError('That email address cannot be used. Check it and try again.', 'invalid')
    case 'session_not_found':
    case 'refresh_token_not_found': return new ServiceError('You are signed out. Log in to continue.', 'unauthenticated')
  }
  if (e.status === 429) return new ServiceError('Too many tries in a short time. Wait a few minutes and try again.', 'rate_limited')
  return toServiceError(error, fallback)
}
