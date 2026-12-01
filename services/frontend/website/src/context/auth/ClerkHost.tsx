import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, type NavigateFunction } from 'react-router-dom'

import { STORAGE_KEYS } from '@/config/site'
import { LOADING_AUTH, SiteAuthContext, createSiteAuthStore } from '@/context/site-auth'
import { readRaw } from '@/lib/storage'
import { SignInUnavailable } from './UnavailableAuth'

/**
 * Clerk (`lib/auth-mode`): the app's side. It provides the sign-in store at
 * once (`loading`) and loads Clerk in its own chunk and its own React root
 * (`ClerkRoot.tsx`), which fills the store in, only when it is needed:
 * something on the page shows or uses the sign-in (`useSiteAuth` calls
 * `need`), or this browser was signed in with an account (the map's hint,
 * `STORAGE_KEYS.signedIn`), whose session Clerk must confirm or clear. Any
 * other visitor never contacts Clerk and gets none of its cookies, as the
 * cookie policy says. So Clerk is never in the bundle every page waits for,
 * and nothing Clerk does can disturb the hydration of the prerendered markup.
 */
export const ClerkHost = ({ publishableKey, children }: { publishableKey: string; children: ReactNode }) => {
  // Read once at mount. Nothing rendered depends on it, so hydration is not affected; AuthRoot never runs in the prerender.
  const [wanted, setWanted] = useState(() => readRaw(STORAGE_KEYS.signedIn) === '1')
  const [store] = useState(() => ({ ...createSiteAuthStore(LOADING_AUTH), need: () => setWanted(true) }))
  const navigate = useNavigate()
  const navigateRef = useRef<NavigateFunction>(navigate)
  useEffect(() => {
    navigateRef.current = navigate
  }, [navigate])

  useEffect(() => {
    if (!wanted) return
    let live = true
    let unmount: (() => void) | null = null
    import('./ClerkRoot')
      .then(({ mountClerk }) => {
        if (live) unmount = mountClerk({ publishableKey, store, navigate: (to, replace) => void navigateRef.current(to, { replace }) })
      })
      .catch((err: unknown) => {
        // The chunk did not load (offline, a deploy replaced it): say sign-in is unavailable rather than spin for ever.
        console.error('[auth] Clerk could not be loaded', err)
        if (live) store.set({ ...LOADING_AUTH, status: 'signedOut', SignIn: SignInUnavailable })
      })
    return () => {
      live = false
      unmount?.()
    }
  }, [wanted, publishableKey, store])

  return <SiteAuthContext.Provider value={store}>{children}</SiteAuthContext.Provider>
}
