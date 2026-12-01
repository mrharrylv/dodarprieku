/**
 * Picks the session for this build: Clerk when a publishable key is set, the
 * Dev fallback in `vite dev` without one, and otherwise a clear "sign-in is
 * not available" (a production build that was not given the key).
 */
import type { ReactNode } from 'react'
import { clerkPublishableKey } from '../lib/env'
import { ClerkSession } from './ClerkSession'
import { DevSession } from './DevSession'
import { UnavailableSession } from './UnavailableSession'

export type SessionKind = 'clerk' | 'dev' | 'unavailable'

export const sessionKind = (key: string | null, isDev: boolean): SessionKind =>
  key !== null ? 'clerk' : isDev ? 'dev' : 'unavailable'

export const SessionRoot = ({ children }: { readonly children: ReactNode }) => {
  const kind = sessionKind(clerkPublishableKey, import.meta.env.DEV)
  if (kind === 'clerk' && clerkPublishableKey !== null) {
    return <ClerkSession publishableKey={clerkPublishableKey}>{children}</ClerkSession>
  }
  if (kind === 'dev') return <DevSession>{children}</DevSession>
  return <UnavailableSession>{children}</UnavailableSession>
}
