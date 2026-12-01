/**
 * Clerk's prebuilt sign-in, themed from the portal's own design tokens. The
 * values are read from the CSS custom properties at mount, never written as
 * literals here, so the card follows index.css (light or dark).
 */
export type ReadToken = (name: string) => string

/** Clerk variable -> the token it takes its value from. */
export const CLERK_TOKENS = {
  colorPrimary: '--fill-accent',
  colorPrimaryForeground: '--text-on-accent',
  colorDanger: '--text-danger',
  colorForeground: '--text-primary',
  colorMutedForeground: '--text-secondary',
  colorBackground: '--surface-raised',
  colorInput: '--surface-raised',
  colorInputForeground: '--text-primary',
  colorBorder: '--border-subtle',
  colorRing: '--ring-accent',
  fontFamily: '--font-sans',
  borderRadius: '--radius-md',
} as const

export type ClerkVariables = Partial<Record<keyof typeof CLERK_TOKENS, string>>

/** Tokens that are not defined (an empty value) are left to Clerk's default. */
export const clerkVariables = (read: ReadToken): ClerkVariables =>
  Object.fromEntries(
    Object.entries(CLERK_TOKENS)
      .map(([variable, token]) => [variable, read(token).trim()] as const)
      .filter(([, value]) => value !== ''),
  )

export const readDocumentToken: ReadToken = (name) =>
  typeof window === 'undefined' ? '' : window.getComputedStyle(document.documentElement).getPropertyValue(name)
