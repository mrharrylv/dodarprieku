import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ClerkSession } from './ClerkSession'
import { useSession } from './session'

const clerk = vi.hoisted(() => ({
  auth: { isLoaded: true, isSignedIn: true as boolean | undefined, getToken: vi.fn(async (): Promise<string | null> => 'jwt') },
  signOut: vi.fn(async (_options?: unknown) => undefined),
  providerProps: {} as Record<string, unknown>,
  signInProps: {} as Record<string, unknown>,
}))

vi.mock('@clerk/react', () => ({
  ClerkProvider: (props: { children: ReactNode } & Record<string, unknown>) => {
    clerk.providerProps = props
    return <>{props.children}</>
  },
  SignIn: (props: Record<string, unknown>) => {
    clerk.signInProps = props
    return <div data-testid="clerk-sign-in" />
  },
  useAuth: () => clerk.auth,
  useUser: () => ({ user: clerk.auth.isSignedIn ? { primaryEmailAddress: { emailAddress: 'admin@example.com' } } : null }),
  useClerk: () => ({ signOut: clerk.signOut }),
}))

const Probe = () => {
  const session = useSession()
  const { SignInView } = session
  return (
    <div>
      <p data-testid="status">{`${session.status} ${session.email ?? '-'}`}</p>
      <button type="button" onClick={() => void session.getAuthorization().then((v) => document.body.setAttribute('data-auth', v ?? 'none'))}>
        token
      </button>
      <button type="button" onClick={() => void session.signOut()}>
        out
      </button>
      <SignInView redirectTo="/abonenti" />
    </div>
  )
}

const mount = () =>
  render(
    <MemoryRouter>
      <ClerkSession publishableKey="pk_test_Y2xlcmsuZXhhbXBsZS5jb20k">
        <Probe />
      </ClerkSession>
    </MemoryRouter>,
  )

beforeEach(() => {
  clerk.auth = { isLoaded: true, isSignedIn: true, getToken: vi.fn(async (): Promise<string | null> => 'jwt') }
  clerk.signOut.mockClear()
})

describe('ClerkSession', () => {
  it('configures the provider with the key, Latvian copy, our tokens and the login page', () => {
    mount()
    expect(clerk.providerProps.publishableKey).toBe('pk_test_Y2xlcmsuZXhhbXBsZS5jb20k')
    expect(clerk.providerProps.localization).toMatchObject({ locale: 'lv-LV' })
    expect(clerk.providerProps.afterSignOutUrl).toBe('/pieslegties')
    expect(clerk.providerProps.appearance).toHaveProperty('variables')
    expect(typeof clerk.providerProps.routerPush).toBe('function')
    expect(typeof clerk.providerProps.routerReplace).toBe('function')
    ;(clerk.providerProps.routerPush as (to: string) => void)('/pieslegties')
    ;(clerk.providerProps.routerReplace as (to: string) => void)('/')
  })

  it('renders Clerk sign-in in place, returning to where the admin was going', () => {
    mount()
    expect(screen.getByTestId('clerk-sign-in')).toBeInTheDocument()
    expect(clerk.signInProps).toMatchObject({ routing: 'hash', fallbackRedirectUrl: '/abonenti' })
  })

  it('reports a signed-in user with a Bearer token, and signs out to the login page', async () => {
    const user = userEvent.setup()
    mount()
    expect(screen.getByTestId('status')).toHaveTextContent('signedIn admin@example.com')
    await user.click(screen.getByRole('button', { name: 'token' }))
    await vi.waitFor(() => expect(document.body.getAttribute('data-auth')).toBe('Bearer jwt'))
    await user.click(screen.getByRole('button', { name: 'out' }))
    expect(clerk.signOut).toHaveBeenCalledWith({ redirectUrl: '/pieslegties' })
  })

  it('reports loading, and signed out with no token', async () => {
    clerk.auth = { isLoaded: false, isSignedIn: undefined, getToken: vi.fn(async () => null) }
    const { unmount } = mount()
    expect(screen.getByTestId('status')).toHaveTextContent('loading -')
    unmount()
    clerk.auth = { isLoaded: true, isSignedIn: false, getToken: vi.fn(async () => null) }
    mount()
    expect(screen.getByTestId('status')).toHaveTextContent('signedOut -')
    await userEvent.setup().click(screen.getByRole('button', { name: 'token' }))
    await vi.waitFor(() => expect(document.body.getAttribute('data-auth')).toBe('none'))
  })
})
