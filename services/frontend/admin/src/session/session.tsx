/**
 * The sign-in boundary. Who the browser says is signed in (Clerk, or the
 * local-only Dev fallback) and how to prove it to the API. The auth context
 * builds on this; pages never talk to Clerk directly, and tests pass a fake.
 */
import { createContext, useContext, type ComponentType, type ReactNode } from 'react'

export type SessionStatus = 'loading' | 'signedOut' | 'signedIn'

export interface SignInViewProps {
  /** Where to go once signed in. */
  readonly redirectTo: string
}

export interface AdminSession {
  readonly status: SessionStatus
  readonly email: string | undefined
  /** The whole Authorization header value, or undefined when signed out. */
  readonly getAuthorization: () => Promise<string | undefined>
  readonly signOut: () => Promise<void>
  /** The sign-in UI the login page renders. */
  readonly SignInView: ComponentType<SignInViewProps>
}

const SessionContext = createContext<AdminSession | undefined>(undefined)

export const SessionProvider = ({ session, children }: { readonly session: AdminSession; readonly children: ReactNode }) => (
  <SessionContext.Provider value={session}>{children}</SessionContext.Provider>
)

export const useSession = (): AdminSession => {
  const session = useContext(SessionContext)
  if (!session) throw new Error('useSession outside a session provider')
  return session
}
