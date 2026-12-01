import { createContext, type ComponentType } from 'react'

/**
 * Who is signed in on this page, whichever sign-in the build uses
 * (`lib/auth-mode.ts`): Clerk, the dev server's local one, or none. Components
 * read it through `hooks/useSiteAuth.ts` and never import Clerk, so a test
 * gives them a plain value and the prerender has no Clerk at all.
 *
 * - `loading`: not known yet. Always the answer while prerendering and
 *   hydrating, so the first paint is the same for everyone.
 * - `signedOut`: show `SignIn` where signing in is needed.
 * - `signedIn`: `email` is the verified address the API will see.
 *
 * `getToken` resolves to the `Authorization` header value for the API
 * (`Bearer <jwt>`, or `Dev <email>` on the dev server), `null` without a
 * session. `signOut` never rejects: a failure is logged and the state stays.
 */
export type SiteAuthStatus = 'loading' | 'signedOut' | 'signedIn'

export interface SiteAuth {
  readonly status: SiteAuthStatus
  readonly email?: string
  readonly getToken: () => Promise<string | null>
  readonly signOut: () => Promise<void>
  /** The sign-in form for this build, rendered inline where it is needed (the account panel, the registration's last step). */
  readonly SignIn: ComponentType
}

const NoSignIn = () => null

/** The prerender's answer, and every page's until a provider says otherwise. */
export const LOADING_AUTH: SiteAuth = {
  status: 'loading',
  getToken: () => Promise.resolve(null),
  signOut: () => Promise.resolve(),
  SignIn: NoSignIn,
}

/**
 * The sign-in state as a store, not a context value: a provider above the
 * app's lazy routes must never change a context value while the page is
 * still hydrating, or React throws away the prerendered markup of every
 * boundary not hydrated yet and renders it again. A store's change reaches
 * only the components that read it (`useSiteAuth`), each of which hydrates
 * with `LOADING_AUTH` and then takes the store's value.
 */
export interface SiteAuthStore {
  readonly get: () => SiteAuth
  readonly subscribe: (listener: () => void) => () => void
  /**
   * Asks the provider to load its sign-in. Clerk loads only once something on
   * the page needs it (`useSiteAuth`), so a visitor who never opens a sign-in
   * never contacts Clerk. Absent where nothing has to load.
   */
  readonly need?: () => void
}

export interface WritableSiteAuthStore extends SiteAuthStore {
  readonly set: (next: SiteAuth) => void
}

export const createSiteAuthStore = (initial: SiteAuth): WritableSiteAuthStore => {
  let current = initial
  const listeners = new Set<() => void>()
  return {
    get: () => current,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    set: (next) => {
      if (next === current) return
      current = next
      for (const listener of listeners) listener()
    },
  }
}

/** A store that always answers `auth`: the default, and what tests provide. */
export const fixedSiteAuth = (auth: SiteAuth): SiteAuthStore => createSiteAuthStore(auth)

export const SiteAuthContext = createContext<SiteAuthStore>(fixedSiteAuth(LOADING_AUTH))
