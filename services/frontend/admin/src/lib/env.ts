/**
 * Build-time settings. The Clerk publishable key is public (it names the
 * Clerk frontend API host), set from the GitHub environment variable
 * CLERK_PUBLISHABLE_KEY at build time. Anything malformed counts as absent.
 */
const PUBLISHABLE_KEY_RE = /^pk_(test|live)_[A-Za-z0-9+/=_-]+$/

export const parsePublishableKey = (raw: unknown): string | null => {
  if (typeof raw !== 'string') return null
  const key = raw.trim()
  return PUBLISHABLE_KEY_RE.test(key) ? key : null
}

export const clerkPublishableKey: string | null = parsePublishableKey(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY)

export const hasClerk = (): boolean => clerkPublishableKey !== null
