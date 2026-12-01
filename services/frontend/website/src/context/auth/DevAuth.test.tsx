import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, it, expect } from 'vitest'

import { authorizationHeader, setAuthorizationProvider } from '@/lib/auth-header'
import { AuthProbe } from '@/test/AuthProbe'
import { DevAuth } from './DevAuth'
import { DEV_SESSION_KEY, devSignIn, resetDevSession } from './dev-session'
import '@/i18n'

const status = () => screen.getByRole('status', { name: 'status' }).textContent

describe('DevAuth, the dev server sign-in', () => {
  afterEach(() => {
    resetDevSession()
    setAuthorizationProvider(null)
    window.sessionStorage.clear()
  })

  it('signs in with an email typed in its own form, and sends it as the Dev scheme', async () => {
    render(<DevAuth><AuthProbe /></DevAuth>)
    expect(status()).toBe('signedOut')
    expect(await authorizationHeader()).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Pieteikties' }))
    expect(screen.getByText('Ievadiet derīgu e-pasta adresi.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/^E-pasts/), { target: { value: 'anna@ulubele.lv' } })
    fireEvent.click(screen.getByRole('button', { name: 'Pieteikties' }))
    await waitFor(() => expect(status()).toBe('signedIn'))
    expect(screen.getByRole('status', { name: 'email' })).toHaveTextContent('anna@ulubele.lv')
    expect(await authorizationHeader()).toBe('Dev anna@ulubele.lv')
  })

  it('picks up the tab session, and signs out', async () => {
    window.sessionStorage.setItem(DEV_SESSION_KEY, 'a@b.lv')
    render(<DevAuth><AuthProbe /></DevAuth>)
    expect(status()).toBe('signedIn')
    fireEvent.click(screen.getByRole('button', { name: 'probe-sign-out' }))
    await waitFor(() => expect(status()).toBe('signedOut'))
    expect(window.sessionStorage.getItem(DEV_SESSION_KEY)).toBeNull()
  })

  it('follows a sign-in made elsewhere on the page', async () => {
    render(<DevAuth><AuthProbe /></DevAuth>)
    act(() => {
      devSignIn('b@c.lv')
    })
    await waitFor(() => expect(status()).toBe('signedIn'))
  })
})
