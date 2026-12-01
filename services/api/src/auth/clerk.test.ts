/**
 * The real Clerk verifier against a locally generated RS256 key pair and a
 * local JWKS: no network, the same jose checks production runs.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair, type CryptoKey, type JWTVerifyGetKey } from 'jose'
import { createLogger } from '../log'
import { createClerkVerifier, remoteJwks } from './clerk'

const HOST = 'clerk.dodarprieku.example.lv'
const ISSUER = `https://${HOST}`
const ALLOWED = new Set(['https://dodarprieku.hagroup.lv', 'https://admin.dodarprieku.hagroup.lv'])
const KID = 'ins_test_key'

let privateKey: CryptoKey
let otherKey: CryptoKey
let jwks: JWTVerifyGetKey

beforeAll(async () => {
  const pair = await generateKeyPair('RS256')
  privateKey = pair.privateKey
  otherKey = (await generateKeyPair('RS256')).privateKey
  const jwk = await exportJWK(pair.publicKey)
  jwks = createLocalJWKSet({ keys: [{ ...jwk, kid: KID, alg: 'RS256', use: 'sig' }] })
})

const nowSeconds = () => Math.floor(Date.now() / 1000)

interface TokenOpts {
  readonly claims?: Record<string, unknown>
  readonly key?: CryptoKey
  readonly issuer?: string
  readonly exp?: number
  readonly sub?: string | null
}

const token = (o: TokenOpts = {}): Promise<string> => {
  let jwt = new SignJWT({ email: 'Owner@Kepa.lv', email_verified: true, azp: 'https://dodarprieku.hagroup.lv', sid: 'sess_1', v: 2, ...o.claims })
    .setProtectedHeader({ alg: 'RS256', kid: KID, typ: 'JWT' })
    .setIssuer(o.issuer ?? ISSUER)
    .setIssuedAt(nowSeconds() - 10)
    .setNotBefore(nowSeconds() - 10)
    .setExpirationTime(o.exp ?? nowSeconds() + 60)
  if (o.sub !== null) jwt = jwt.setSubject(o.sub ?? 'user_123')
  return jwt.sign(o.key ?? privateKey)
}

const setup = () => {
  const lines: string[] = []
  const log = createLogger({}, (l) => lines.push(l))
  const verifier = createClerkVerifier({ host: HOST, isAuthorizedParty: (azp) => ALLOWED.has(azp), log, jwks })
  return { verifier, lines }
}

describe('Clerk verifier', () => {
  it('accepts a valid session token and returns the normalised email claim', async () => {
    const { verifier } = setup()
    expect(await verifier.verify(`Bearer ${await token()}`)).toEqual({ email: 'owner@kepa.lv' })
  })

  it('accepts a token without azp, and one from the admin origin', async () => {
    const { verifier } = setup()
    expect(await verifier.verify(`Bearer ${await token({ claims: { azp: undefined } })}`)).toEqual({ email: 'owner@kepa.lv' })
    const admin = await token({ claims: { azp: 'https://admin.dodarprieku.hagroup.lv' } })
    expect(await verifier.verify(`Bearer ${admin}`)).toEqual({ email: 'owner@kepa.lv' })
  })

  it('needs the Bearer scheme', async () => {
    const { verifier } = setup()
    const t = await token()
    expect(await verifier.verify(undefined)).toBeUndefined()
    expect(await verifier.verify(t)).toBeUndefined()
    expect(await verifier.verify(`Dev owner@kepa.lv`)).toBeUndefined()
    expect(await verifier.verify(`Bearer not.a.jwt`)).toBeUndefined()
  })

  it('refuses a token signed by another key', async () => {
    const { verifier, lines } = setup()
    expect(await verifier.verify(`Bearer ${await token({ key: otherKey })}`)).toBeUndefined()
    expect(lines.some((l) => l.includes('session token rejected'))).toBe(true)
    expect(lines.join('\n')).not.toContain('owner@kepa.lv')
  })

  it('refuses another issuer, an expired token and a token without sub', async () => {
    const { verifier } = setup()
    expect(await verifier.verify(`Bearer ${await token({ issuer: 'https://evil.example.com' })}`)).toBeUndefined()
    expect(await verifier.verify(`Bearer ${await token({ exp: nowSeconds() - 30 })}`)).toBeUndefined()
    expect(await verifier.verify(`Bearer ${await token({ sub: null })}`)).toBeUndefined()
  })

  it('tolerates five seconds of clock skew on expiry, no more', async () => {
    const { verifier } = setup()
    expect(await verifier.verify(`Bearer ${await token({ exp: nowSeconds() - 2 })}`)).toEqual({ email: 'owner@kepa.lv' })
    expect(await verifier.verify(`Bearer ${await token({ exp: nowSeconds() - 8 })}`)).toBeUndefined()
  })

  it('refuses a symmetric (HS256) token even if it names the right issuer', async () => {
    const { verifier } = setup()
    const hs = await new SignJWT({ email: 'owner@kepa.lv' })
      .setProtectedHeader({ alg: 'HS256', kid: KID })
      .setIssuer(ISSUER)
      .setSubject('user_123')
      .setExpirationTime(nowSeconds() + 60)
      .sign(new TextEncoder().encode('a-shared-secret-of-enough-length-000'))
    expect(await verifier.verify(`Bearer ${hs}`)).toBeUndefined()
  })

  it('refuses a token minted for an origin that is not ours', async () => {
    const { verifier, lines } = setup()
    expect(await verifier.verify(`Bearer ${await token({ claims: { azp: 'https://evil.example.com' } })}`)).toBeUndefined()
    expect(await verifier.verify(`Bearer ${await token({ claims: { azp: 42 } })}`)).toBeUndefined()
    expect(lines.some((l) => l.includes('"reason":"azp"'))).toBe(true)
  })

  it('refuses a pending session (sts: pending)', async () => {
    const { verifier } = setup()
    expect(await verifier.verify(`Bearer ${await token({ claims: { sts: 'pending' } })}`)).toBeUndefined()
    expect(await verifier.verify(`Bearer ${await token({ claims: { sts: 'active' } })}`)).toEqual({ email: 'owner@kepa.lv' })
  })

  it('signs nobody in without the email claim, and warns once how to configure it', async () => {
    const { verifier, lines } = setup()
    const noEmail = await token({ claims: { email: undefined } })
    expect(await verifier.verify(`Bearer ${noEmail}`)).toBeUndefined()
    expect(await verifier.verify(`Bearer ${noEmail}`)).toBeUndefined()
    const warnings = lines.filter((l) => l.includes('"level":"warn"'))
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toContain('{{user.primary_email_address}}')
  })

  it('refuses a token whose email is not verified, and warns once how to configure the claim', async () => {
    const { verifier, lines } = setup()
    for (const email_verified of [false, undefined, 'true', 1]) {
      expect(await verifier.verify(`Bearer ${await token({ claims: { email_verified } })}`)).toBeUndefined()
    }
    const warnings = lines.filter((l) => l.includes('"level":"warn"'))
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toContain('{{user.email_verified}}')
  })

  it('refuses an email claim that is not an email address', async () => {
    const { verifier, lines } = setup()
    expect(await verifier.verify(`Bearer ${await token({ claims: { email: 'not-an-email' } })}`)).toBeUndefined()
    expect(lines.filter((l) => l.includes('"level":"warn"'))[0]).toContain('not an email address')
  })
})

describe('remote key set', () => {
  it('is built once per host and reused', () => {
    expect(remoteJwks('a.clerk.example.com')).toBe(remoteJwks('a.clerk.example.com'))
    expect(remoteJwks('a.clerk.example.com')).not.toBe(remoteJwks('b.clerk.example.com'))
  })

  it('is what a verifier uses when none is injected (no request is made for a token without Bearer)', async () => {
    const v = createClerkVerifier({ host: 'c.clerk.example.com', isAuthorizedParty: () => true, log: createLogger({}, () => undefined) })
    expect(await v.verify(undefined)).toBeUndefined()
  })
})
