/**
 * Clerk session tokens: `Authorization: Bearer <jwt>`, RS256, signed by the
 * instance's keys at https://<fapi-host>/.well-known/jwks.json.
 *
 * The email comes from custom session-token claims, which have to be added in
 * the Clerk dashboard (Sessions, Customize session token):
 *   { "email": "{{user.primary_email_address}}", "email_verified": "{{user.email_verified}}" }
 * The email is the whole identity (the admin role included), so a token whose
 * `email_verified` is not the boolean true signs nobody in: an unverified
 * address must never map to someone else's account. Without either claim
 * nobody can sign in; the first such token logs a warning saying so.
 */
import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose'
import { errorFields, type Logger } from '../log'
import { credentialsOf, verifiedEmail, type Verifier } from './credentials'

/** Seconds of clock difference tolerated on exp / nbf / iat. */
export const CLOCK_TOLERANCE_SECONDS = 5

const JWKS_CACHE = new Map<string, JWTVerifyGetKey>()

/** One key set per host per container: jose caches the keys and refetches on an unknown kid. */
export const remoteJwks = (host: string): JWTVerifyGetKey => {
  const cached = JWKS_CACHE.get(host)
  if (cached) return cached
  const jwks = createRemoteJWKSet(new URL(`https://${host}/.well-known/jwks.json`))
  JWKS_CACHE.set(host, jwks)
  return jwks
}

export interface ClerkVerifierOptions {
  /** The Frontend API host, e.g. "clerk.dodarprieku.lv". */
  readonly host: string
  /** True for an origin allowed to hold a token (the `azp` claim). */
  readonly isAuthorizedParty: (azp: string) => boolean
  readonly log: Logger
  /** Tests pass a local key set; production fetches the instance's. */
  readonly jwks?: JWTVerifyGetKey
}

type Rejection = 'azp' | 'pending' | 'email' | 'unverified'

/** Why a cryptographically valid token still signs nobody in, or undefined. */
const rejectionOf = (payload: JWTPayload, isAuthorizedParty: (azp: string) => boolean): Rejection | undefined => {
  const { azp, sts } = payload as { azp?: unknown; sts?: unknown }
  if (azp !== undefined && (typeof azp !== 'string' || !isAuthorizedParty(azp))) return 'azp'
  if (sts === 'pending') return 'pending'
  if (verifiedEmail((payload as { email?: unknown }).email) === undefined) return 'email'
  if ((payload as { email_verified?: unknown }).email_verified !== true) return 'unverified'
  return undefined
}

export const createClerkVerifier = (opts: ClerkVerifierOptions): Verifier => {
  const jwks = opts.jwks ?? remoteJwks(opts.host)
  const issuer = `https://${opts.host}`
  const warned = new Set<'email' | 'unverified'>()
  const warnOnce = (kind: 'email' | 'unverified', message: string): void => {
    if (warned.has(kind)) return
    warned.add(kind)
    opts.log.warn(message)
  }
  const warnNoEmail = (payload: JWTPayload): void => {
    const present = (payload as { email?: unknown }).email !== undefined
    warnOnce(
      'email',
      present
        ? 'Clerk session token has an email claim that is not an email address'
        : 'Clerk session token has no email claim: add {"email": "{{user.primary_email_address}}"} to the session token in the Clerk dashboard',
    )
  }
  const warnUnverified = (): void =>
    warnOnce(
      'unverified',
      'Clerk session token refused: email_verified is not true. The session token needs {"email_verified": "{{user.email_verified}}"}, and email verification at sign-up must stay on',
    )
  return {
    verify: async (authorization) => {
      const token = credentialsOf(authorization, 'Bearer')
      if (token === undefined) return undefined
      let payload: JWTPayload
      try {
        ;({ payload } = await jwtVerify(token, jwks, {
          issuer,
          algorithms: ['RS256'],
          clockTolerance: CLOCK_TOLERANCE_SECONDS,
          requiredClaims: ['sub', 'exp'],
        }))
      } catch (err) {
        opts.log.info('session token rejected', { reason: (err as { code?: string }).code ?? errorFields(err).errorName ?? 'error' })
        return undefined
      }
      const rejection = rejectionOf(payload, opts.isAuthorizedParty)
      if (rejection === 'email') warnNoEmail(payload)
      else if (rejection === 'unverified') warnUnverified()
      else if (rejection) opts.log.info('session token rejected', { reason: rejection })
      if (rejection) return undefined
      return { email: verifiedEmail((payload as { email?: unknown }).email)! }
    },
  }
}
