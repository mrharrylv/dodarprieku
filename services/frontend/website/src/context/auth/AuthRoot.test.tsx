import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, it, expect, vi } from 'vitest'

const env = vi.hoisted(() => ({ ENV: { clerkPublishableKey: null as string | null } }))

vi.mock('@/config/env', () => env)
vi.mock('./ClerkHost', () => ({
  ClerkHost: ({ publishableKey, children }: { publishableKey: string; children: ReactNode }) => (
    <div data-testid="clerk" data-key={publishableKey}>{children}</div>
  ),
}))
vi.mock('./DevAuth', () => ({ DevAuth: ({ children }: { children: ReactNode }) => <div data-testid="dev">{children}</div> }))

const { AuthRoot } = await import('./AuthRoot')

describe('AuthRoot', () => {
  afterEach(() => {
    env.ENV.clerkPublishableKey = null
  })

  it('uses Clerk when the build has a key', () => {
    env.ENV.clerkPublishableKey = 'pk_test_abc'
    render(<AuthRoot><p>app</p></AuthRoot>)
    expect(screen.getByTestId('clerk')).toHaveAttribute('data-key', 'pk_test_abc')
    expect(screen.getByText('app')).toBeInTheDocument()
  })

  it('uses the local sign-in on the dev server without a key (tests run as one)', () => {
    render(<AuthRoot><p>app</p></AuthRoot>)
    expect(screen.getByTestId('dev')).toContainElement(screen.getByText('app'))
  })
})
