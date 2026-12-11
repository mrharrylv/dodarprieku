/**
 * The real sign-in: Clerk's provider (Latvian copy, themed from our tokens,
 * routed through react-router) and a bridge that turns its hooks into an
 * AdminSession. Only this file and SessionRoot import Clerk.
 */
import { ClerkProvider, SignIn, useAuth, useClerk, useUser, type ClerkProviderProps } from '@clerk/react'
import { clerkLv } from '@shared/clerk-lv'
import { useCallback, useMemo, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { PATHS } from '../paths'
import { clerkVariables, readDocumentToken } from './clerk-appearance'
import { SessionProvider, type AdminSession, type SignInViewProps } from './session'

const localization = clerkLv as unknown as NonNullable<ClerkProviderProps['localization']>

/** Sign in or sign up (an invited admin may not have a Clerk user yet). */
const ClerkSignInView = ({ redirectTo }: SignInViewProps) => (
  <SignIn routing="hash" fallbackRedirectUrl={redirectTo} />
)

const ClerkBridge = ({ children }: { readonly children: ReactNode }) => {
  const { isLoaded, isSignedIn, getToken } = useAuth()
  const { user } = useUser()
  const clerk = useClerk()

  const getAuthorization = useCallback(async () => {
    const token = await getToken()
    return token ? `Bearer ${token}` : undefined
  }, [getToken])

  const signOut = useCallback(() => clerk.signOut({ redirectUrl: PATHS.login }), [clerk])

  const email = user?.primaryEmailAddress?.emailAddress
  const status = !isLoaded ? 'loading' : isSignedIn ? 'signedIn' : 'signedOut'
  const session = useMemo<AdminSession>(
    () => ({ status, email, getAuthorization, signOut, SignInView: ClerkSignInView }),
    [status, email, getAuthorization, signOut],
  )
  return <SessionProvider session={session}>{children}</SessionProvider>
}

export const ClerkSession = ({ publishableKey, children }: { readonly publishableKey: string; readonly children: ReactNode }) => {
  const navigate = useNavigate()
  const appearance = useMemo(() => ({ variables: clerkVariables(readDocumentToken) }), [])
  return (
    <ClerkProvider
      publishableKey={publishableKey}
      localization={localization}
      appearance={appearance}
      afterSignOutUrl={PATHS.login}
      routerPush={(to) => navigate(to)}
      routerReplace={(to) => navigate(to, { replace: true })}
    >
      <ClerkBridge>{children}</ClerkBridge>
    </ClerkProvider>
  )
}
