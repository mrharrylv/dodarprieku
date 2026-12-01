import { ClerkProvider, SignIn, useAuth, useClerk, useUser, type ClerkProviderProps } from '@clerk/react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'

import { clerkLv } from '@shared/clerk-lv'

import type { SiteAuth, WritableSiteAuthStore } from '@/context/site-auth'
import { bearer, setAuthorizationProvider } from '@/lib/auth-header'
import { clerkAppearance } from '@/lib/clerk-appearance'
import { sameOriginPath } from '@/lib/same-origin-path'
import { currentAddress, signInSlots, subscribeSignInSlots } from './clerk-slots'
import { ClerkSignInSlot } from './ClerkSignInSlot'

/** The app router's navigation, handed over by `ClerkHost`. */
export type Navigate = (to: string, replace: boolean) => void

export interface ClerkRootProps {
  readonly publishableKey: string
  readonly store: WritableSiteAuthStore
  readonly navigate: Navigate
}

const readToken = (token: string): string => getComputedStyle(document.documentElement).getPropertyValue(token)

/** Clerk's state, written into the app's sign-in store. Renders nothing. */
const ClerkBridge = ({ store }: { store: WritableSiteAuthStore }) => {
  const { isLoaded, isSignedIn, getToken } = useAuth()
  const { user } = useUser()
  const clerk = useClerk()
  const email = user?.primaryEmailAddress?.emailAddress

  const token = useCallback(async () => bearer(await getToken()), [getToken])

  // A layout effect, so the header is there before the app acts on the new state.
  useLayoutEffect(() => setAuthorizationProvider(token), [token])

  const signOut = useCallback(async () => {
    try {
      await clerk.signOut({ redirectUrl: currentAddress() })
    } catch (err) {
      console.error('[auth] sign-out failed', err)
    }
  }, [clerk])

  const value = useMemo<SiteAuth>(() => {
    const common = { getToken: token, signOut, SignIn: ClerkSignInSlot }
    if (!isLoaded) return { status: 'loading', ...common }
    if (isSignedIn !== true) return { status: 'signedOut', ...common }
    // Signed in, but the user object has not arrived yet: not known.
    if (email === undefined) return { status: 'loading', ...common }
    return { status: 'signedIn', email, ...common }
  }, [isLoaded, isSignedIn, email, token, signOut])

  useLayoutEffect(() => store.set(value), [store, value])
  return null
}

/** Clerk's `<SignIn>` in every place the app has asked for it (`clerk-slots.ts`). */
const SignInPortals = () => {
  const slots = useSyncExternalStore(subscribeSignInSlots, signInSlots)
  return slots.map((slot) =>
    createPortal(
      <SignIn routing="hash" withSignUp forceRedirectUrl={slot.back} signUpForceRedirectUrl={slot.back} />,
      slot.node,
      String(slot.id),
    ),
  )
}

/** Clerk's provider, the bridge into the app's store, and the sign-in portals. */
export const ClerkApp = ({ publishableKey, store, navigate }: ClerkRootProps) => {
  const appearance = useMemo(() => clerkAppearance(readToken), [])
  const go = useCallback(
    (replace: boolean) => (to: string) => {
      const path = sameOriginPath(to, window.location.origin)
      if (path === null) window.location.assign(to)
      else navigate(path, replace)
    },
    [navigate],
  )
  const routerPush = useMemo(() => go(false), [go])
  const routerReplace = useMemo(() => go(true), [go])

  // Leaving the page or switching the sign-in off: the app sends no stale token.
  useEffect(
    () => () => {
      setAuthorizationProvider(null)
    },
    [],
  )

  return (
    <ClerkProvider
      publishableKey={publishableKey}
      localization={clerkLv as NonNullable<ClerkProviderProps['localization']>}
      appearance={appearance}
      afterSignOutUrl="/"
      routerPush={routerPush}
      routerReplace={routerReplace}
    >
      <ClerkBridge store={store} />
      <SignInPortals />
    </ClerkProvider>
  )
}
