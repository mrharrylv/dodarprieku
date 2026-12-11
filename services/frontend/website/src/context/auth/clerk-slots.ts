/**
 * Where Clerk's sign-in goes on the page. Clerk runs in a React root of its
 * own (`ClerkRoot.tsx`, loaded after hydration), so the app never waits for
 * it and no Clerk state ever changes a context above the app's lazy routes.
 * Each place that shows the sign-in registers an element here; the Clerk root
 * renders Clerk's `<SignIn>` into every registered element through a portal.
 */
export interface SignInSlot {
  readonly id: number
  readonly node: HTMLElement
  /** Where sign-in and sign-up come back to: the address the slot was shown at. */
  readonly back: string
}

let slots: readonly SignInSlot[] = []
let nextId = 1
const listeners = new Set<() => void>()

const publish = (next: readonly SignInSlot[]) => {
  slots = next
  for (const listener of listeners) listener()
}

/** Registers `node`; returns the function that removes it again. */
export const addSignInSlot = (node: HTMLElement, back: string): (() => void) => {
  const slot: SignInSlot = { id: nextId++, node, back }
  publish([...slots, slot])
  return () => publish(slots.filter((s) => s !== slot))
}

/** Where the visitor is now, without Clerk's own `#/...` step: where sign-in and sign-up come back to. */
export const currentAddress = (): string => `${window.location.pathname}${window.location.search}`

export const signInSlots = (): readonly SignInSlot[] => slots

export const subscribeSignInSlots = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
