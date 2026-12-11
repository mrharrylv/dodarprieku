import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CLERK_TOKENS, clerkVariables, readDocumentToken } from './clerk-appearance'
import { useSession } from './session'
import { sessionKind } from './SessionRoot'
import { UnavailableSession, unavailableSession } from './UnavailableSession'

describe('sessionKind', () => {
  it('prefers Clerk, then the dev fallback, then unavailable', () => {
    expect(sessionKind('pk_test_abc', false)).toBe('clerk')
    expect(sessionKind('pk_test_abc', true)).toBe('clerk')
    expect(sessionKind(null, true)).toBe('dev')
    expect(sessionKind(null, false)).toBe('unavailable')
  })
})

describe('useSession', () => {
  it('fails loudly outside a provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const Bare = () => <p>{useSession().status}</p>
    expect(() => render(<Bare />)).toThrow(/outside a session provider/)
  })
})

describe('UnavailableSession', () => {
  it('is signed out, sends no token and says sign-in is not available', async () => {
    const View = () => {
      const { SignInView, status } = useSession()
      return (
        <>
          <p data-testid="status">{status}</p>
          <SignInView redirectTo="/" />
        </>
      )
    }
    render(<UnavailableSession><View /></UnavailableSession>)
    expect(screen.getByTestId('status')).toHaveTextContent('signedOut')
    expect(screen.getByRole('alert')).toHaveTextContent('Pieslēgšanās šobrīd nav pieejama.')
    await expect(unavailableSession.getAuthorization()).resolves.toBeUndefined()
    await expect(unavailableSession.signOut()).resolves.toBeUndefined()
  })
})

describe('clerkVariables', () => {
  it('maps every Clerk variable to its token and drops undefined tokens', () => {
    const read = (name: string) => (name === '--radius-md' ? '' : ` value-of(${name}) `)
    const vars = clerkVariables(read)
    expect(vars.colorPrimary).toBe('value-of(--fill-accent)')
    expect(vars.fontFamily).toBe('value-of(--font-sans)')
    expect(vars.borderRadius).toBeUndefined()
    expect(Object.keys(vars)).toHaveLength(Object.keys(CLERK_TOKENS).length - 1)
  })

  it('reads a token from the document root', () => {
    document.documentElement.style.setProperty('--fill-accent', 'oklch(0.5 0.1 25)')
    expect(readDocumentToken('--fill-accent').trim()).toBe('oklch(0.5 0.1 25)')
    document.documentElement.style.removeProperty('--fill-accent')
  })
})
