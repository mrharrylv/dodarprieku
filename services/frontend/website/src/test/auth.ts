import { vi } from 'vitest'

import { LOADING_AUTH, type SiteAuth } from '@/context/site-auth'
import { FakeSignIn } from './FakeSignIn'

/**
 * A `SiteAuth` for component tests: no Clerk, a spy for sign-out, and a token
 * the API client would send. Pass it to `renderWithProviders({ auth })`.
 */
export const fakeAuth = (overrides: Partial<SiteAuth> = {}): SiteAuth => ({
  ...LOADING_AUTH,
  getToken: vi.fn(() => Promise.resolve('Bearer test')),
  signOut: vi.fn(() => Promise.resolve()),
  SignIn: FakeSignIn,
  ...overrides,
})

export const signedInAs = (email: string, overrides: Partial<SiteAuth> = {}): SiteAuth =>
  fakeAuth({ status: 'signedIn', email, ...overrides })

export const signedOut = (overrides: Partial<SiteAuth> = {}): SiteAuth => fakeAuth({ status: 'signedOut', ...overrides })
