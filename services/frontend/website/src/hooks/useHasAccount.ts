import { useEffect, useSyncExternalStore } from 'react'

import { STORAGE_KEYS } from '@/config/site'
import { fetchMe } from '@/lib/account-api'
import { readRaw, remove, writeRaw } from '@/lib/storage'
import { useHydrated } from './useHydrated'
import { usePassiveSiteAuth } from './useSiteAuth'

/**
 * Whether the person signed in here has an organisation's account (a charity,
 * or an admin): they do not need "+ Kļūt par saņēmēju". Someone signed in
 * with Clerk who has no account yet still does. `null` until hydrated.
 *
 * It never loads Clerk itself (`usePassiveSiteAuth`): `ClerkHost` loads it
 * when the hint below is set, or when a sign-in is shown. Clerk takes a
 * moment to load, so a local hint, written from every
 * `GET /api/auth/me` answer and cleared on sign-out, gives the first hydrated
 * paint its answer: the button does not flash in and out. Once Clerk knows,
 * a signed-out visitor is answered at once (no request), and a signed-in one
 * is confirmed with one `/api/auth/me` per address. The hint is a
 * convenience, never trusted for anything else: the API decides every request
 * on the session token. One store for the page, so the account panel's
 * answers reach the map's buttons at once.
 */
type HasAccount = boolean | null

export const HAS_ACCOUNT_HINT = STORAGE_KEYS.signedIn

let current: HasAccount = null
let checkedFor: string | null = null
const listeners = new Set<() => void>()

export const setHasAccount = (next: boolean): void => {
  if (next) writeRaw(HAS_ACCOUNT_HINT, '1')
  else remove(HAS_ACCOUNT_HINT)
  if (current === next) return
  current = next
  for (const listener of listeners) listener()
}

/** Asks the API once per signed-in address. A failure other than 401 keeps what is known. */
const confirm = (email: string): void => {
  if (checkedFor === email) return
  checkedFor = email
  void fetchMe().then((me) => {
    if (checkedFor !== email) return
    if (me.ok) setHasAccount(me.data.role !== null)
    else if (me.error === 'unauthorized') setHasAccount(false)
  })
}

/** Tests only: forget what is known. */
export const resetHasAccount = (): void => {
  current = null
  checkedFor = null
  listeners.clear()
  remove(HAS_ACCOUNT_HINT)
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const snapshot = (): boolean => current ?? readRaw(HAS_ACCOUNT_HINT) === '1'

export const useHasAccount = (): HasAccount => {
  const hydrated = useHydrated()
  const { status, email } = usePassiveSiteAuth()
  const value = useSyncExternalStore(subscribe, snapshot, () => null)

  useEffect(() => {
    if (!hydrated) return
    if (status === 'signedOut') {
      checkedFor = null
      setHasAccount(false)
    } else if (status === 'signedIn' && email !== undefined) {
      confirm(email)
    }
  }, [hydrated, status, email])

  return hydrated ? value : null
}
