/**
 * A production build without a Clerk key: nobody can sign in, and the login
 * page says so plainly instead of showing a form that cannot work.
 */
import { useMemo, type ReactNode } from 'react'
import { lv } from '../i18n/lv'
import { Notice } from '../pages/AuthShell'
import { SessionProvider, type AdminSession } from './session'

const UnavailableView = () => <Notice tone="error">{lv.auth.unavailable}</Notice>

export const unavailableSession: AdminSession = {
  status: 'signedOut',
  email: undefined,
  getAuthorization: async () => undefined,
  signOut: async () => undefined,
  SignInView: UnavailableView,
}

export const UnavailableSession = ({ children }: { readonly children: ReactNode }) => {
  const session = useMemo(() => unavailableSession, [])
  return <SessionProvider session={session}>{children}</SessionProvider>
}
