import { useContext, useEffect, useSyncExternalStore } from 'react'

import { LOADING_AUTH, SiteAuthContext, type SiteAuth } from '@/context/site-auth'

/** Every hydration renders the prerender's answer; the store's comes right after. */
const serverSnapshot = (): SiteAuth => LOADING_AUTH

/**
 * The page's sign-in, without asking for it: `loading` until the provider has
 * loaded for another reason. For what only follows the sign-in (the map's
 * account hint), so a page that shows no sign-in never loads Clerk.
 */
export const usePassiveSiteAuth = (): SiteAuth => {
  const store = useContext(SiteAuthContext)
  return useSyncExternalStore(store.subscribe, store.get, serverSnapshot)
}

/** The page's sign-in (`context/site-auth.ts`), loading it if it is not yet: for what shows or needs a sign-in. */
export const useSiteAuth = (): SiteAuth => {
  const store = useContext(SiteAuthContext)
  useEffect(() => store.need?.(), [store])
  return usePassiveSiteAuth()
}
