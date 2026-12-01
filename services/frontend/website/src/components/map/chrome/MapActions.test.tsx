import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ROUTES } from '@/config/site'
import { HAS_ACCOUNT_HINT, resetHasAccount } from '@/hooks/useHasAccount'
import { fakeFetch } from '@/lib/snapshot.fixtures'
import { signedInAs, signedOut } from '@/test/auth'
import { renderWithProviders } from '@/test/render'
import { HelpTab } from './InfoTabs'
import { MapActions } from './MapActions'

const ME = '/api/auth/me'
const meAnswers = (role: string | null) =>
  vi.stubGlobal('fetch', fakeFetch({ [ME]: { body: { ok: true, data: { email: 'a@b.lv', role, ...(role === 'charity' ? { charityId: 'c1' } : {}) } } } }))
const anonymous = () => vi.stubGlobal('fetch', fakeFetch({ [ME]: { status: 401, body: { ok: false, error: 'unauthorized' } } }))
const both = (
  <>
    <MapActions />
    <HelpTab />
  </>
)
const registerLinks = () => screen.queryAllByRole('link', { name: /Kļūt par saņēmēju/ })

describe('"+ Kļūt par saņēmēju" and who sees it', () => {
  afterEach(() => resetHasAccount())

  it('is offered to a signed-out visitor, top right and in the info panel, with no request', async () => {
    anonymous()
    renderWithProviders(both, { auth: signedOut() })
    expect(await screen.findAllByRole('link', { name: /Kļūt par saņēmēju/ })).toHaveLength(2)
    // Signed out, nothing to ask: an anonymous visitor's page logs no 401.
    expect(fetch).not.toHaveBeenCalled()
  })

  it('drops a stale hint once the sign-in says signed out', async () => {
    anonymous()
    window.localStorage.setItem(HAS_ACCOUNT_HINT, '1')
    renderWithProviders(both, { auth: signedOut() })
    await waitFor(() => expect(registerLinks()).toHaveLength(2))
    expect(window.localStorage.getItem(HAS_ACCOUNT_HINT)).toBeNull()
  })

  it('is hidden everywhere from someone signed in whose address has an account', async () => {
    meAnswers('charity')
    renderWithProviders(both, { auth: signedInAs('a@b.lv') })
    await waitFor(() => expect(registerLinks()).toHaveLength(0))
    expect(window.localStorage.getItem(HAS_ACCOUNT_HINT)).toBe('1')
    // The way into the account stays, on the right where its panel opens.
    expect(screen.getByRole('group', { name: 'Pieteikšanās' })).toContainElement(screen.getAllByRole('link', { name: 'Mans konts' })[0] ?? null)
  })

  it('stays for someone signed in with no organisation yet: they may still register', async () => {
    meAnswers(null)
    window.localStorage.setItem(HAS_ACCOUNT_HINT, '1')
    renderWithProviders(both, { auth: signedInAs('a@b.lv') })
    await waitFor(() => expect(registerLinks()).toHaveLength(2))
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('trusts the hint while the sign-in is loading, so the button does not flash', () => {
    const fetcher = vi.fn()
    vi.stubGlobal('fetch', fetcher)
    window.localStorage.setItem(HAS_ACCOUNT_HINT, '1')
    renderWithProviders(both)
    expect(registerLinks()).toHaveLength(0)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('keeps what it knows when the check fails for another reason than the session', async () => {
    vi.stubGlobal('fetch', fakeFetch({ [ME]: { status: 503, body: { ok: false, error: 'server' } } }))
    window.localStorage.setItem(HAS_ACCOUNT_HINT, '1')
    renderWithProviders(both, { auth: signedInAs('a@b.lv') })
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))
    expect(registerLinks()).toHaveLength(0)
  })

  it('drops the hint when the API refuses the session', async () => {
    anonymous()
    window.localStorage.setItem(HAS_ACCOUNT_HINT, '1')
    renderWithProviders(both, { auth: signedInAs('a@b.lv') })
    await waitFor(() => expect(registerLinks()).toHaveLength(2))
  })

  it('offers "Mans konts" under it, on the right, to everyone', () => {
    anonymous()
    renderWithProviders(<MapActions />)
    const group = screen.getByRole('group', { name: 'Pieteikšanās' })
    const links = within(group).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Kļūt par saņēmēju', 'Mans konts'])
    expect(links[1]).toHaveAttribute('href', ROUTES.account)
    expect(links[1]).toHaveAttribute('data-dock-trigger', 'account')
  })

  it('fades out under a docked panel rather than vanishing, out of reach meanwhile', () => {
    anonymous()
    renderWithProviders(<MapActions hidden />)
    const group = screen.getByRole('group', { name: 'Pieteikšanās' })
    expect(group).toHaveAttribute('inert')
    expect(group).toHaveClass('opacity-0', 'transition-opacity')
  })

  it('stacks the two on a phone, so the row stays narrow and clear of the zoom buttons at the bottom right', () => {
    anonymous()
    renderWithProviders(<MapActions />)
    const group = screen.getByRole('group', { name: 'Pieteikšanās' })
    const classes = group.className.split(/\s+/)
    expect(classes).toContain('flex-col')
    expect(classes).not.toContain('justify-center')
  })
})
