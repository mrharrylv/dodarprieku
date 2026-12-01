import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fail, ok } from '../test/fetch'
import { renderApp } from '../test/render'
import { FAKE_TOKEN } from '../test/session'

const signedOut = { status: 'signedOut' } as const

describe('sign-in', () => {
  it('sends a signed-out visitor to the login page with the sign-in, keeping where they were going', async () => {
    const { calls } = renderApp('/organizacijas', {}, signedOut)
    expect(await screen.findByRole('heading', { name: 'Pieslēgties' })).toBeInTheDocument()
    expect(screen.getByTestId('sign-in')).toHaveAttribute('data-redirect', '/organizacijas')
    expect(calls.some((c) => c.url === '/api/auth/me')).toBe(false)
  })

  it('shows a skeleton while the session is loading', async () => {
    renderApp('/pieslegties', {}, { status: 'loading' })
    expect(await screen.findByText('Ielādē…')).toBeInTheDocument()
    expect(screen.queryByTestId('sign-in')).not.toBeInTheDocument()
  })

  it('lets an admin in, sending the session token on every call', async () => {
    const { calls } = renderApp('/abonenti', { 'GET /api/admin/subscribers': () => ok([]) })
    expect(await screen.findByRole('heading', { name: 'Abonenti' })).toBeInTheDocument()
    expect(calls.find((c) => c.url === '/api/auth/me')?.headers.authorization).toBe(FAKE_TOKEN)
    expect(calls.find((c) => c.url.startsWith('/api/admin/subscribers'))?.headers.authorization).toBe(FAKE_TOKEN)
  })

  it('sends an admin on the login page to the dashboard', async () => {
    renderApp('/pieslegties')
    expect(await screen.findByRole('heading', { name: 'Pārskats' })).toBeInTheDocument()
  })

  it('refuses a charity account and offers to sign out', async () => {
    const { signOut } = renderApp('/', { 'GET /api/auth/me': () => ok({ email: 'org@x.lv', role: 'charity', charityId: 'c1' }) })
    expect(await screen.findByRole('alert')).toHaveTextContent('Šim kontam nav administratora tiesību')
    expect(screen.getByText('Pieslēdzies kā org@x.lv')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mēģināt vēlreiz' })).not.toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Iziet un lietot citu kontu' }))
    expect(signOut).toHaveBeenCalledTimes(1)
    expect(await screen.findByTestId('sign-in')).toBeInTheDocument()
    expect(screen.getByText('Jūs esat izgājis no sistēmas.')).toBeInTheDocument()
  })

  it('refuses a Clerk user with no account here', async () => {
    renderApp('/', { 'GET /api/auth/me': () => ok({ email: 'new@x.lv', role: null }) })
    expect(await screen.findByRole('alert')).toHaveTextContent('nav administratora tiesību')
  })

  it('explains a token the API rejects', async () => {
    renderApp('/', { 'GET /api/auth/me': () => fail(401, 'unauthorized') })
    expect(await screen.findByRole('alert')).toHaveTextContent('Serveris nepieņēma šo pieslēgšanos')
  })

  it('offers a retry when the API cannot be reached, and lets the admin in once it answers', async () => {
    let up = false
    renderApp('/', { 'GET /api/auth/me': () => (up ? ok({ email: 'admin@example.com', role: 'admin' }) : Promise.reject(new TypeError('offline'))) })
    expect(await screen.findByRole('alert')).toHaveTextContent(/interneta savienojumu/)
    up = true
    await userEvent.setup().click(screen.getByRole('button', { name: 'Mēģināt vēlreiz' }))
    expect(await screen.findByRole('heading', { name: 'Pārskats' })).toBeInTheDocument()
  })

  it('logs out through the session', async () => {
    const { signOut } = renderApp('/abonenti', { 'GET /api/admin/subscribers': () => ok([]) })
    await screen.findByRole('heading', { name: 'Abonenti' })
    await userEvent.setup().click(screen.getByRole('button', { name: 'Iziet' }))
    expect(await screen.findByText('Jūs esat izgājis no sistēmas.')).toBeInTheDocument()
    expect(signOut).toHaveBeenCalledTimes(1)
  })

  it('ends the session on a later 401 and says it expired', async () => {
    const { signOut } = renderApp('/abonenti', { 'GET /api/admin/subscribers': () => fail(401, 'unauthorized') })
    expect(await screen.findByText('Sesija ir beigusies. Lūdzu, pieslēdzieties vēlreiz.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Pieslēgties' })).toBeInTheDocument()
    await waitFor(() => expect(signOut).toHaveBeenCalled())
  })

  it('sends an old set-password link to the dashboard', async () => {
    renderApp('/parole?token=abc')
    expect(await screen.findByRole('heading', { name: 'Pārskats' })).toBeInTheDocument()
  })
})
