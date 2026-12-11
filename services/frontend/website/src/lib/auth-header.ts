/**
 * Where the API client gets its `Authorization` header from.
 *
 * The sign-in in use (`context/auth/`) registers one provider for the page:
 * Clerk's returns `Bearer <session token>`, the dev server's local sign-in
 * returns `Dev <email>`. With none registered, or a provider that has no
 * session, requests go without the header and the API answers 401 to the
 * ones that need it. A provider that throws counts as no session: a request
 * is never lost to a failed token refresh, it is just sent unauthenticated.
 */

import { DEV_AUTH_SCHEME } from '@shared/contracts'

export type AuthorizationProvider = () => Promise<string | null>

let provider: AuthorizationProvider | null = null

/** Registers the page's provider; `null` removes it. Returns a function that removes this one. */
export const setAuthorizationProvider = (next: AuthorizationProvider | null): (() => void) => {
  provider = next
  return () => {
    if (provider === next) provider = null
  }
}

/** The header value for the next request, or `null` to send none. */
export const authorizationHeader = async (): Promise<string | null> => {
  if (provider === null) return null
  try {
    const value = await provider()
    return value === null || value.trim() === '' ? null : value
  } catch (err) {
    console.warn('[auth] could not get a session token; sending the request without one', err)
    return null
  }
}

/** `Bearer <token>`, or `null` for no token. */
export const bearer = (token: string | null | undefined): string | null =>
  token === null || token === undefined || token === '' ? null : `Bearer ${token}`

/** The dev server's local sign-in: `Dev <email>`. A deployed API refuses it. */
export const devAuthorization = (email: string): string => `${DEV_AUTH_SCHEME} ${email}`
