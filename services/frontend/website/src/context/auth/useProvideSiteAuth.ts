import { useLayoutEffect, useState } from 'react'

import { LOADING_AUTH, createSiteAuthStore, type SiteAuth, type SiteAuthStore } from '@/context/site-auth'

/**
 * A provider's store, kept up to date with `value`. A layout effect, so the
 * store holds the new state before any child's effect acts on it.
 */
export const useProvideSiteAuth = (value: SiteAuth): SiteAuthStore => {
  const [store] = useState(() => createSiteAuthStore(LOADING_AUTH))
  useLayoutEffect(() => store.set(value), [store, value])
  return store
}
