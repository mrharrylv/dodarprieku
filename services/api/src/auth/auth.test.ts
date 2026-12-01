import { describe, expect, it } from 'vitest'
import { createLogger } from '../log'
import { testConfig } from '../test/helpers'
import { credentialsOf, verifiedEmail } from './credentials'
import { hashIp } from './ip-hash'
import { createVerifier, devVerifier, offVerifier } from './verifier'

const KEY = `pk_test_${Buffer.from('happy-fox-1.clerk.accounts.dev$').toString('base64')}`

const capture = () => {
  const lines: string[] = []
  return { lines, log: createLogger({}, (l) => lines.push(l)) }
}

describe('ip hash', () => {
  it('is keyed, hex, and never contains the address', () => {
    expect(hashIp('1.2.3.4', 'k')).toMatch(/^[0-9a-f]{64}$/)
    expect(hashIp('1.2.3.4', 'k')).not.toBe(hashIp('1.2.3.4', 'other'))
    expect(hashIp('1.2.3.4', 'k')).not.toContain('1.2.3.4')
  })
})

describe('credentials', () => {
  it('reads the value of the named scheme only, case-insensitively', () => {
    expect(credentialsOf('Bearer abc.def', 'Bearer')).toBe('abc.def')
    expect(credentialsOf('  bearer   abc  ', 'Bearer')).toBe('abc')
    expect(credentialsOf('Dev a@b.lv', 'Bearer')).toBeUndefined()
    expect(credentialsOf('Bearer', 'Bearer')).toBeUndefined()
    expect(credentialsOf('', 'Bearer')).toBeUndefined()
    expect(credentialsOf(undefined, 'Bearer')).toBeUndefined()
  })

  it('normalises an email and refuses anything else', () => {
    expect(verifiedEmail(' A@B.lv ')).toBe('a@b.lv')
    expect(verifiedEmail('not-an-email')).toBeUndefined()
    expect(verifiedEmail(42)).toBeUndefined()
    expect(verifiedEmail(undefined)).toBeUndefined()
  })
})

describe('Dev and Off verifiers', () => {
  it('Dev trusts `Dev <email>` and nothing else', async () => {
    expect(await devVerifier.verify('Dev Admin@Example.com')).toEqual({ email: 'admin@example.com' })
    expect(await devVerifier.verify('Dev nope')).toBeUndefined()
    expect(await devVerifier.verify('Bearer admin@example.com')).toBeUndefined()
    expect(await devVerifier.verify(undefined)).toBeUndefined()
  })

  it('Off signs nobody in', async () => {
    expect(await offVerifier.verify('Dev a@b.lv')).toBeUndefined()
    expect(await offVerifier.verify('Bearer x')).toBeUndefined()
  })
})

describe('createVerifier', () => {
  it('a deployed API without a key is off, says so at cold start, and never accepts the Dev scheme', async () => {
    const { lines, log } = capture()
    const v = createVerifier(testConfig(), log)
    expect(await v.verify('Dev admin@hagroup.lv')).toBeUndefined()
    expect(lines.some((l) => l.includes('sign-in is off: CLERK_PUBLISHABLE_KEY is empty'))).toBe(true)
  })

  it('a local API without a key accepts the Dev scheme', async () => {
    const { lines, log } = capture()
    const v = createVerifier(testConfig({ ENVIRONMENT: 'local' }), log)
    expect(await v.verify('Dev a@b.lv')).toEqual({ email: 'a@b.lv' })
    expect(lines.some((l) => l.includes('Dev scheme'))).toBe(true)
  })

  it('with a key, local or not, uses Clerk and refuses the Dev scheme', async () => {
    for (const env of ['dev', 'local']) {
      const { log } = capture()
      const v = createVerifier(testConfig({ ENVIRONMENT: env, CLERK_PUBLISHABLE_KEY: KEY }), log)
      expect(await v.verify('Dev a@b.lv')).toBeUndefined()
      expect(await v.verify(undefined)).toBeUndefined()
    }
  })
})
