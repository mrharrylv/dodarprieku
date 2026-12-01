/**
 * Which sign-in this build offers (doc/specs/dodarprieku.md, "Sign-in").
 *
 * - `clerk`: a publishable key was configured. Google, an email code or an SMS
 *   code, through Clerk's own components.
 * - `dev`: the Vite dev server with no key. A plain email field, sent to the
 *   local API as `Authorization: Dev <email>`, which only a local API accepts.
 * - `unavailable`: a production build with no key. Nobody can sign in, and the
 *   sign-in panel says so instead of showing a form that cannot work.
 */
export type AuthMode = 'clerk' | 'dev' | 'unavailable'

export const authMode = ({ clerkKey, isDev }: { readonly clerkKey: string | null; readonly isDev: boolean }): AuthMode => {
  if (clerkKey !== null) return 'clerk'
  return isDev ? 'dev' : 'unavailable'
}
