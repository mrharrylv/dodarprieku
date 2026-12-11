/** The verifier seam's types and the header parsing every verifier shares. */
import { isEmail, normaliseEmail } from '../../../shared/src/validate'

export interface VerifiedUser {
  readonly email: string
}

export interface Verifier {
  readonly verify: (authorization: string | undefined) => Promise<VerifiedUser | undefined>
}

/** "<scheme> <value>" -> value, when the scheme matches (case-insensitively). */
export const credentialsOf = (authorization: string | undefined, scheme: string): string | undefined => {
  if (authorization === undefined) return undefined
  const m = /^(\S+)\s+(\S.*)$/.exec(authorization.trim())
  if (!m || m[1]!.toLowerCase() !== scheme.toLowerCase()) return undefined
  return m[2]!.trim()
}

/** A normalised, well-formed email, or undefined. */
export const verifiedEmail = (raw: unknown): string | undefined => {
  if (typeof raw !== 'string') return undefined
  const email = normaliseEmail(raw)
  return isEmail(email) ? email : undefined
}
