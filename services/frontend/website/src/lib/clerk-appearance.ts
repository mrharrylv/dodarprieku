/**
 * Clerk's sign-in, dressed in the site's tokens (`index.css`).
 *
 * Clerk renders its own components, styled by `appearance.variables`. Each
 * variable is read from the design token that plays the same part on this
 * site, so a re-theme reaches the sign-in too and no colour is written here.
 * `read` returns a custom property's computed value, '' when it is not set;
 * an unset token leaves Clerk's own default in place rather than an empty
 * value that would blank the colour.
 *
 * The site is light only (Harry, 2026-11-26), so the values are read once.
 */

/** Clerk variable: the token it is read from. */
export const CLERK_TOKENS = {
  colorPrimary: '--fill-accent',
  colorPrimaryForeground: '--text-on-accent',
  colorBackground: '--surface-raised',
  colorForeground: '--text-primary',
  colorMutedForeground: '--text-secondary',
  colorInput: '--surface-raised',
  colorInputForeground: '--text-primary',
  colorBorder: '--border-strong',
  colorRing: '--ring-accent',
  fontFamily: '--font-sans',
  borderRadius: '--radius-lg',
} as const

export type ClerkVariables = Partial<Record<keyof typeof CLERK_TOKENS, string>>

/** The Clerk layout pieces, as utility classes: full width in the dock, no card of its own on a card. */
export const CLERK_ELEMENTS = {
  rootBox: 'w-full',
  cardBox: 'w-full max-w-full shadow-none',
} as const

export const clerkVariables = (read: (token: string) => string): ClerkVariables =>
  Object.fromEntries(
    Object.entries(CLERK_TOKENS)
      .map(([variable, token]) => [variable, read(token).trim()] as const)
      .filter(([, value]) => value !== ''),
  )

export const clerkAppearance = (read: (token: string) => string) => ({
  variables: clerkVariables(read),
  elements: CLERK_ELEMENTS,
})
