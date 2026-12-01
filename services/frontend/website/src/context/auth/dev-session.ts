import { isEmail, normaliseEmail } from '@shared/validate'

/**
 * The dev server's local sign-in: an email address kept in this tab's session
 * storage, sent to the local API as `Authorization: Dev <email>`.
 *
 * Only `npm run dev` without a Clerk key reaches this module (`lib/auth-mode`);
 * a production build never has it, which is why its key is not in
 * `STORAGE_KEYS` and the cookie policy: no visitor's browser ever holds it.
 */
export const DEV_SESSION_KEY = 'dodarprieku.dev-auth'

let current: string | null | undefined
const listeners = new Set<() => void>()

const store = (): Storage | null => {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage
  } catch {
    return null
  }
}

const readStored = (): string | null => {
  try {
    const raw = store()?.getItem(DEV_SESSION_KEY) ?? null
    return raw !== null && isEmail(raw) ? raw : null
  } catch {
    return null
  }
}

/** The signed-in address, or `null`. */
export const devEmail = (): string | null => {
  if (current === undefined) current = readStored()
  return current
}

const publish = (next: string | null) => {
  current = next
  for (const listener of listeners) listener()
}

/** Signs in as `email` once it is a valid address; returns whether it was. */
export const devSignIn = (email: string): boolean => {
  const normalised = normaliseEmail(email)
  if (!isEmail(normalised)) return false
  try {
    store()?.setItem(DEV_SESSION_KEY, normalised)
  } catch {
    // Storage blocked: signed in for this page only.
  }
  publish(normalised)
  return true
}

export const devSignOut = (): void => {
  try {
    store()?.removeItem(DEV_SESSION_KEY)
  } catch {
    // Already unreachable, which is signed out.
  }
  publish(null)
}

export const subscribeDevSession = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Tests only: forget the cached address. */
export const resetDevSession = (): void => {
  current = undefined
  listeners.clear()
}
