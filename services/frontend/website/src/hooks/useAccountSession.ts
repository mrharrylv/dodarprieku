import { useCallback, useEffect, useState } from 'react'

import type { AccountView, Me } from '@shared/contracts'

import { fetchAccount, fetchMe, type ApiFailureKind } from '@/lib/account-api'
import { setHasAccount } from './useHasAccount'
import { useSiteAuth } from './useSiteAuth'

/**
 * - `signedOut`: show the sign-in.
 * - `rejected`: signed in, but the API does not accept the session (401). Only
 *   signing out and in again helps, so that is what is offered.
 * - `noAccount`: signed in, and this address has no organisation here yet.
 * - `notCharity`: an admin's address, which has no charity page.
 */
export type AccountSession =
  | { readonly kind: 'loading' }
  | { readonly kind: 'signedOut' }
  | { readonly kind: 'rejected' }
  | { readonly kind: 'error'; readonly error: ApiFailureKind }
  | { readonly kind: 'noAccount'; readonly me: Me }
  | { readonly kind: 'notCharity'; readonly me: Me }
  | { readonly kind: 'ready'; readonly me: Me; readonly account: AccountView }

type Loaded = Exclude<AccountSession, { kind: 'loading' } | { kind: 'signedOut' }>

/** What `GET /api/auth/me` then `GET /api/account` add up to, for someone signed in. Pure, so each branch is testable. */
export const loadSession = async (): Promise<Loaded> => {
  const me = await fetchMe()
  if (!me.ok) return me.error === 'unauthorized' ? { kind: 'rejected' } : { kind: 'error', error: me.error }
  if (me.data.role === null) return { kind: 'noAccount', me: me.data }
  if (me.data.role !== 'charity') return { kind: 'notCharity', me: me.data }
  const account = await fetchAccount()
  if (account.ok) return { kind: 'ready', me: me.data, account: account.data }
  if (account.error === 'unauthorized') return { kind: 'rejected' }
  if (account.error === 'forbidden') return { kind: 'notCharity', me: me.data }
  return { kind: 'error', error: account.error }
}

/** Whether the map should stop offering "Kļūt par saņēmēju", from what was loaded; `null` when it says nothing. */
const hasAccountFrom = (loaded: Loaded): boolean | null => {
  if (loaded.kind === 'ready' || loaded.kind === 'notCharity') return true
  if (loaded.kind === 'noAccount' || loaded.kind === 'rejected') return false
  return null
}

/**
 * The account on `/konts`, for whoever is signed in (`useSiteAuth`). Loads
 * once the sign-in knows who that is, and again for another address.
 */
export const useAccountSession = () => {
  const auth = useSiteAuth()
  const [loaded, setLoaded] = useState<{ readonly email: string; readonly session: Loaded } | null>(null)
  const [signingOut, setSigningOut] = useState(false)
  const [generation, setGeneration] = useState(0)
  const email = auth.status === 'signedIn' ? auth.email : undefined

  useEffect(() => {
    if (email === undefined) return
    let live = true
    void loadSession().then((session) => {
      const known = hasAccountFrom(session)
      if (known !== null) setHasAccount(known)
      if (live) setLoaded({ email, session })
    })
    return () => {
      live = false
    }
  }, [email, generation])

  const reload = useCallback(() => {
    setLoaded(null)
    setGeneration((g) => g + 1)
  }, [])

  const replaceAccount = useCallback(
    (account: AccountView) =>
      setLoaded((l) => (l !== null && l.session.kind === 'ready' ? { ...l, session: { ...l.session, account } } : l)),
    [],
  )

  // The map's hint is cleared by `useHasAccount` once the sign-in says signed out; a failed sign-out keeps both.
  const { signOut: authSignOut } = auth
  const signOut = useCallback(async () => {
    setSigningOut(true)
    await authSignOut()
    setSigningOut(false)
  }, [authSignOut])

  const session: AccountSession =
    auth.status === 'signedOut'
      ? { kind: 'signedOut' }
      : loaded !== null && loaded.email === email
        ? loaded.session
        : { kind: 'loading' }

  return { session, reload, replaceAccount, signOut, signingOut }
}
