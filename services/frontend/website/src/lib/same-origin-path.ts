/**
 * `to` as a path the router can push, or `null` when it names another origin
 * (Google's sign-in, Clerk's own pages), which only a full navigation reaches.
 */
export const sameOriginPath = (to: string, origin: string): string | null => {
  try {
    const url = new URL(to, origin)
    return url.origin === origin ? `${url.pathname}${url.search}${url.hash}` : null
  } catch {
    return null
  }
}
