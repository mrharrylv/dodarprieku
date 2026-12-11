import { createRoot } from 'react-dom/client'

import { ClerkApp, type ClerkRootProps } from './ClerkApp'

/**
 * Starts Clerk in a React root of its own, in an empty element at the end of
 * the body (its sign-in appears through portals, its dialogs where Clerk puts
 * them). Returns the function that stops it again.
 */
export const mountClerk = (props: ClerkRootProps): (() => void) => {
  const container = document.createElement('div')
  container.setAttribute('data-clerk-root', '')
  document.body.appendChild(container)
  const root = createRoot(container)
  root.render(<ClerkApp {...props} />)
  return () => {
    // Not inside the app's own commit, which is where this is called from.
    queueMicrotask(() => {
      root.unmount()
      container.remove()
    })
  }
}
