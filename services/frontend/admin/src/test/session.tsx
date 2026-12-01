/**
 * A stand-in for the sign-in boundary (Clerk is never loaded in tests): a
 * session that starts signed in or out, signs out for real, and renders a
 * marker where Clerk's sign-in would be.
 */
import { useMemo, useState, type ReactNode } from 'react'
import { vi } from 'vitest'
import { SessionProvider, type AdminSession, type SessionStatus, type SignInViewProps } from '../session/session'

export interface FakeSessionOptions {
  readonly status?: SessionStatus
  readonly email?: string
  readonly token?: string
}

export const FAKE_TOKEN = 'Bearer test-token'

const FakeSignIn = ({ redirectTo }: SignInViewProps) => <div data-testid="sign-in" data-redirect={redirectTo} />

export const createFakeSession = (options: FakeSessionOptions = {}) => {
  const signOutSpy = vi.fn()
  const Provider = ({ children }: { readonly children: ReactNode }) => {
    const [status, setStatus] = useState<SessionStatus>(options.status ?? 'signedIn')
    const session = useMemo<AdminSession>(
      () => ({
        status,
        email: status === 'signedIn' ? (options.email ?? 'admin@example.com') : undefined,
        getAuthorization: async () => (status === 'signedIn' ? (options.token ?? FAKE_TOKEN) : undefined),
        signOut: async () => {
          signOutSpy()
          setStatus('signedOut')
        },
        SignInView: FakeSignIn,
      }),
      [status],
    )
    return <SessionProvider session={session}>{children}</SessionProvider>
  }
  return { Provider, signOutSpy }
}
