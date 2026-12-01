import { useEffect, useRef } from 'react'

import { addSignInSlot, currentAddress } from './clerk-slots'

/**
 * The place Clerk's sign-in appears (`clerk-slots.ts`). Hash routing keeps
 * Clerk's steps in the fragment, so the page's own address (`/konts`,
 * `/registreties?pieprasit=...`) and the registration draft stay as they are;
 * after Google's redirect, or an email or SMS code, the visitor comes back to
 * the same address.
 */
export const ClerkSignInSlot = () => {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = ref.current
    return node === null ? undefined : addSignInSlot(node, currentAddress())
  }, [])
  return <div ref={ref} className="w-full" />
}
