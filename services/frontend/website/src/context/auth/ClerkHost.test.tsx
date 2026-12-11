import { act, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, describe, it, expect, vi } from 'vitest'

import type { WritableSiteAuthStore } from '@/context/site-auth'
import { STORAGE_KEYS } from '@/config/site'
import { usePassiveSiteAuth } from '@/hooks/useSiteAuth'
import { AuthProbe } from '@/test/AuthProbe'
import '@/i18n'

const root = vi.hoisted(() => ({
  props: null as null | { publishableKey: string; store: WritableSiteAuthStore; navigate: (to: string, replace: boolean) => void },
  stopped: 0,
}))

vi.mock('./ClerkRoot', () => {
  return {
    mountClerk: (props: NonNullable<typeof root.props>) => {
      root.props = props
      return () => {
        root.stopped += 1
      }
    },
  }
})

const { ClerkHost } = await import('./ClerkHost')

const Address = () => <output aria-label="address">{useLocation().pathname}</output>

const renderHost = () =>
  render(
    <MemoryRouter initialEntries={['/konts']}>
      <ClerkHost publishableKey="pk_test_abc">
        <AuthProbe />
        <Address />
      </ClerkHost>
    </MemoryRouter>,
  )

describe('ClerkHost, the app side of Clerk', () => {
  afterEach(() => {
    root.props = null
    root.stopped = 0
    window.localStorage.clear()
  })

  it('renders the app at once as loading, then starts Clerk with the key and the store', async () => {
    renderHost()
    expect(screen.getByRole('status', { name: 'status' })).toHaveTextContent('loading')
    await waitFor(() => expect(root.props?.publishableKey).toBe('pk_test_abc'))
    act(() => root.props?.store.set({ ...root.props.store.get(), status: 'signedIn', email: 'a@b.lv' }))
    expect(screen.getByRole('status', { name: 'status' })).toHaveTextContent('signedIn')
  })

  it("hands Clerk the app router's navigation", async () => {
    renderHost()
    await waitFor(() => expect(root.props).not.toBeNull())
    act(() => root.props?.navigate('/registreties', false))
    expect(screen.getByRole('status', { name: 'address' })).toHaveTextContent('/registreties')
  })

  it('stops Clerk when it unmounts', async () => {
    const { unmount } = renderHost()
    await waitFor(() => expect(root.props).not.toBeNull())
    const before = root.stopped
    unmount()
    expect(root.stopped).toBe(before + 1)
  })

  it('does not load Clerk on a page where nothing asks for the sign-in', async () => {
    const Passive = () => <output aria-label="passive">{usePassiveSiteAuth().status}</output>
    render(
      <MemoryRouter>
        <ClerkHost publishableKey="pk_test_abc">
          <Passive />
        </ClerkHost>
      </MemoryRouter>,
    )
    await new Promise((r) => setTimeout(r, 20))
    expect(root.props).toBeNull()
    expect(screen.getByRole('status', { name: 'passive' })).toHaveTextContent('loading')
  })

  it('loads Clerk without a sign-in on the page for someone this browser saw signed in with an account', async () => {
    window.localStorage.setItem(STORAGE_KEYS.signedIn, '1')
    const Passive = () => <output aria-label="passive">{usePassiveSiteAuth().status}</output>
    render(
      <MemoryRouter>
        <ClerkHost publishableKey="pk_test_abc">
          <Passive />
        </ClerkHost>
      </MemoryRouter>,
    )
    await waitFor(() => expect(root.props?.publishableKey).toBe('pk_test_abc'))
    act(() => root.props?.store.set({ ...root.props.store.get(), status: 'signedOut' }))
    expect(screen.getByRole('status', { name: 'passive' })).toHaveTextContent('signedOut')
  })
})
