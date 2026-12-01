import { describe, it, expect } from 'vitest'

import { authMode } from './auth-mode'

describe('authMode', () => {
  it('uses Clerk whenever a key is configured, dev server or not', () => {
    expect(authMode({ clerkKey: 'pk_test_abc', isDev: true })).toBe('clerk')
    expect(authMode({ clerkKey: 'pk_live_abc', isDev: false })).toBe('clerk')
  })

  it('falls back to the local Dev sign-in only on the dev server', () => {
    expect(authMode({ clerkKey: null, isDev: true })).toBe('dev')
    expect(authMode({ clerkKey: null, isDev: false })).toBe('unavailable')
  })
})
