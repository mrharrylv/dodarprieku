import { describe, it, expect } from 'vitest'

import { CLERK_TOKENS, clerkAppearance, clerkVariables } from './clerk-appearance'

describe('clerkVariables', () => {
  it('reads every variable from its token', () => {
    const read = (token: string) => ` value-of(${token}) `
    const vars = clerkVariables(read)
    for (const [variable, token] of Object.entries(CLERK_TOKENS)) {
      expect(vars[variable as keyof typeof CLERK_TOKENS]).toBe(`value-of(${token})`)
    }
  })

  it("leaves out a token that is not set, so Clerk's default stays", () => {
    const vars = clerkVariables((token) => (token === '--fill-accent' ? 'oklch(0.45 0.1 150)' : ''))
    expect(vars).toEqual({ colorPrimary: 'oklch(0.45 0.1 150)' })
  })

  it('names only tokens, never a literal colour', () => {
    for (const token of Object.values(CLERK_TOKENS)) expect(token).toMatch(/^--[a-z-]+$/)
  })
})

describe('clerkAppearance', () => {
  it('carries the variables and the layout classes', () => {
    const appearance = clerkAppearance(() => '')
    expect(appearance.variables).toEqual({})
    expect(appearance.elements.rootBox).toBe('w-full')
  })
})
