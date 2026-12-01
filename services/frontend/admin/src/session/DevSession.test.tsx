import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEV_EMAIL_KEY, DevSession, devAuthorization } from './DevSession'
import { useSession } from './session'

const Probe = () => {
  const session = useSession()
  const { SignInView } = session
  return (
    <div>
      <p data-testid="status">{session.status}</p>
      <button type="button" onClick={() => void session.getAuthorization().then((v) => document.body.setAttribute('data-auth', v ?? 'none'))}>
        token
      </button>
      <button type="button" onClick={() => void session.signOut()}>
        out
      </button>
      {session.status === 'signedOut' && <SignInView redirectTo="/" />}
    </div>
  )
}

afterEach(() => {
  window.sessionStorage.clear()
  document.body.removeAttribute('data-auth')
})

describe('DevSession', () => {
  it('builds the Dev authorization header', () => {
    expect(devAuthorization('a@b.lv')).toBe('Dev a@b.lv')
  })

  it('signs in with a valid email only, remembers it for the tab, and signs out', async () => {
    const user = userEvent.setup()
    render(<DevSession><Probe /></DevSession>)
    expect(screen.getByTestId('status')).toHaveTextContent('signedOut')
    expect(screen.getByRole('status')).toHaveTextContent('Lokālā izstrāde')
    await user.click(screen.getByRole('button', { name: 'Pieslēgties' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Ievadiet derīgu e-pasta adresi.')
    await user.type(screen.getByLabelText('E-pasts'), '  Admin@Example.com ')
    await user.click(screen.getByRole('button', { name: 'Pieslēgties' }))
    expect(screen.getByTestId('status')).toHaveTextContent('signedIn')
    expect(window.sessionStorage.getItem(DEV_EMAIL_KEY)).toBe('admin@example.com')
    await user.click(screen.getByRole('button', { name: 'token' }))
    await vi.waitFor(() => expect(document.body.getAttribute('data-auth')).toBe('Dev admin@example.com'))
    await user.click(screen.getByRole('button', { name: 'out' }))
    expect(screen.getByTestId('status')).toHaveTextContent('signedOut')
    expect(window.sessionStorage.getItem(DEV_EMAIL_KEY)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'token' }))
    await vi.waitFor(() => expect(document.body.getAttribute('data-auth')).toBe('none'))
  })

  it('starts signed in from the stored email', () => {
    window.sessionStorage.setItem(DEV_EMAIL_KEY, 'admin@example.com')
    render(<DevSession><Probe /></DevSession>)
    expect(screen.getByTestId('status')).toHaveTextContent('signedIn')
  })

  it('works, signed out, when sessionStorage throws', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const user = userEvent.setup()
    render(<DevSession><Probe /></DevSession>)
    expect(screen.getByTestId('status')).toHaveTextContent('signedOut')
    await user.type(screen.getByLabelText('E-pasts'), 'admin@example.com')
    await user.click(screen.getByRole('button', { name: 'Pieslēgties' }))
    expect(screen.getByTestId('status')).toHaveTextContent('signedIn')
    expect(warn).toHaveBeenCalledTimes(2)
  })
})
