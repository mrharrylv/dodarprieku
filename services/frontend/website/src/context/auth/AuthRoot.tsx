import type { ReactNode } from 'react'

import { ENV } from '@/config/env'
import { authMode } from '@/lib/auth-mode'
import { ClerkHost } from './ClerkHost'
import { DevAuth } from './DevAuth'
import { UnavailableAuth } from './UnavailableAuth'

/**
 * The sign-in this build uses, around the app (`lib/auth-mode`). Browser only:
 * `main.tsx` renders it, `entry-server.tsx` does not, so the prerender never
 * loads Clerk and every page is prerendered as `loading`. Clerk itself loads
 * in its own chunk once the page is up (`ClerkHost`).
 */
export const AuthRoot = ({ children }: { children: ReactNode }) => {
  // `import.meta.env.DEV` itself, not ENV.isDev, so a production build drops the dev sign-in entirely.
  const mode = authMode({ clerkKey: ENV.clerkPublishableKey, isDev: import.meta.env.DEV })
  if (mode === 'clerk' && ENV.clerkPublishableKey !== null) {
    return <ClerkHost publishableKey={ENV.clerkPublishableKey}>{children}</ClerkHost>
  }
  if (mode === 'dev') return <DevAuth>{children}</DevAuth>
  return <UnavailableAuth>{children}</UnavailableAuth>
}
