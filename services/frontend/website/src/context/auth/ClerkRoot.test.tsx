import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'

import { clerkLv } from '@shared/clerk-lv'

import { LOADING_AUTH, SiteAuthContext, createSiteAuthStore, type WritableSiteAuthStore } from '@/context/site-auth'
import { authorizationHeader, setAuthorizationProvider } from '@/lib/auth-header'
import { AuthProbe } from '@/test/AuthProbe'

/** What the fake Clerk says; each test sets it before mounting. */
const clerk = vi.hoisted(() => ({
  auth: { isLoaded: false, isSignedIn: undefined as boolean | undefined },
  user: null as null | { primaryEmailAddress: { emailAddress: string } | null },
  token: 'jwt-token' as string | null,
  signOut: vi.fn((_options?: unknown) => Promise.resolve()),
  provider: {} as Record<string, unknown>,
  signIn: [] as Record<string, unknown>[],
}))

vi.mock('@clerk/react', () => ({
  ClerkProvider: (props: { children: ReactNode } & Record<string, unknown>) => {
    clerk.provider = props
    return <>{props.children}</>
  },
  SignIn: (props: Record<string, unknown>) => {
    clerk.signIn.push(props)
    return <div data-testid="clerk-sign-in" />
  },
  useAuth: () => ({ ...clerk.auth, getToken: () => Promise.resolve(clerk.token) }),
  useUser: () => ({ user: clerk.user }),
  useClerk: () => ({ signOut: clerk.signOut }),
}))

const { mountClerk } = await import('./ClerkRoot')

const status = () => screen.getByRole('status', { name: 'status' }).textContent

describe('ClerkRoot, Clerk in its own React root', () => {
  let store: WritableSiteAuthStore
  let stop: (() => void) | null = null
  const navigate = vi.fn()

  const start = () => {
    render(
      <SiteAuthContext.Provider value={store}>
        <AuthProbe />
      </SiteAuthContext.Provider>,
    )
    act(() => {
      stop = mountClerk({ publishableKey: 'pk_test_Y2xlcmsuZXhhbXBsZS5jb20k', store, navigate })
    })
  }

  beforeEach(() => {
    store = createSiteAuthStore(LOADING_AUTH)
    clerk.auth = { isLoaded: false, isSignedIn: undefined }
    clerk.user = null
    clerk.token = 'jwt-token'
    clerk.signIn = []
    clerk.signOut.mockClear()
    navigate.mockClear()
    window.history.replaceState(null, '', '/konts?x=1')
  })

  afterEach(async () => {
    await act(async () => {
      stop?.()
      await Promise.resolve()
    })
    stop = null
    setAuthorizationProvider(null)
  })

  it('passes the key, the Latvian copy and the site tokens to Clerk, outside the app root', () => {
    start()
    expect(clerk.provider.publishableKey).toBe('pk_test_Y2xlcmsuZXhhbXBsZS5jb20k')
    expect(clerk.provider.localization).toBe(clerkLv)
    expect(clerk.provider.afterSignOutUrl).toBe('/')
    expect(clerk.provider.appearance).toMatchObject({ elements: { rootBox: 'w-full' } })
    expect(document.querySelector('[data-clerk-root]')).not.toBeNull()
  })

  it('is loading until Clerk has loaded', () => {
    start()
    expect(status()).toBe('loading')
  })

  it("is signed out once Clerk says so, and puts Clerk's sign-in where the page asks, coming back to that address", async () => {
    clerk.auth = { isLoaded: true, isSignedIn: false }
    start()
    expect(status()).toBe('signedOut')
    const slot = await screen.findByTestId('clerk-sign-in')
    expect(screen.getByRole('status', { name: 'status' }).parentElement).toContainElement(slot)
    expect(clerk.signIn.at(-1)).toMatchObject({ routing: 'hash', withSignUp: true, forceRedirectUrl: '/konts?x=1', signUpForceRedirectUrl: '/konts?x=1' })
  })

  it('waits for the user before saying who is signed in', () => {
    clerk.auth = { isLoaded: true, isSignedIn: true }
    start()
    expect(status()).toBe('loading')
  })

  it('is signed in with the primary email, and sends the session token as a Bearer header', async () => {
    clerk.auth = { isLoaded: true, isSignedIn: true }
    clerk.user = { primaryEmailAddress: { emailAddress: 'anna@ulubele.lv' } }
    start()
    expect(status()).toBe('signedIn')
    expect(screen.getByRole('status', { name: 'email' })).toHaveTextContent('anna@ulubele.lv')
    expect(await authorizationHeader()).toBe('Bearer jwt-token')
    clerk.token = null
    expect(await authorizationHeader()).toBeNull()
  })

  it('signs out back to the same address, and logs a failure instead of throwing', async () => {
    clerk.auth = { isLoaded: true, isSignedIn: true }
    clerk.user = { primaryEmailAddress: { emailAddress: 'anna@ulubele.lv' } }
    start()
    fireEvent.click(screen.getByRole('button', { name: 'probe-sign-out' }))
    await waitFor(() => expect(clerk.signOut).toHaveBeenCalledWith({ redirectUrl: '/konts?x=1' }))

    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    clerk.signOut.mockImplementationOnce(() => Promise.reject(new Error('offline')))
    fireEvent.click(screen.getByRole('button', { name: 'probe-sign-out' }))
    await waitFor(() => expect(error).toHaveBeenCalledOnce())
  })

  it("routes Clerk's own navigation through the app's router, and leaves other sites to the browser", () => {
    start()
    const push = clerk.provider.routerPush as (to: string) => void
    const replace = clerk.provider.routerReplace as (to: string) => void
    push('/registreties')
    expect(navigate).toHaveBeenLastCalledWith('/registreties', false)
    replace(`${window.location.origin}/konts`)
    expect(navigate).toHaveBeenLastCalledWith('/konts', true)

    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, origin: window.location.origin, assign })
    push('https://accounts.google.com/o/oauth2')
    expect(assign).toHaveBeenCalledWith('https://accounts.google.com/o/oauth2')
    expect(navigate).toHaveBeenCalledTimes(2)
    vi.unstubAllGlobals()
  })

  it('stops: its element leaves the page and no token is sent any more', async () => {
    clerk.auth = { isLoaded: true, isSignedIn: true }
    clerk.user = { primaryEmailAddress: { emailAddress: 'anna@ulubele.lv' } }
    start()
    await act(async () => {
      stop?.()
      await Promise.resolve()
    })
    stop = null
    expect(document.querySelector('[data-clerk-root]')).toBeNull()
    expect(await authorizationHeader()).toBeNull()
  })
})
