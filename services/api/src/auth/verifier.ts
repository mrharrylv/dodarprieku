/**
 * Who is calling: the Authorization header -> a verified email, or nobody.
 * Three implementations, chosen once per container by `createVerifier`:
 *
 *   - Clerk (auth/clerk.ts): a Clerk session token, `Bearer <jwt>`.
 *   - Dev: `Dev <email>`, trusted as is. Only a local API without a Clerk key.
 *   - Off: no key on a deployed API. Every request is signed out; the public
 *     endpoints keep working.
 */
import { DEV_AUTH_SCHEME } from '../../../shared/src/contracts'
import { isAllowedOrigin, type AppConfig } from '../config'
import type { Logger } from '../log'
import { createClerkVerifier } from './clerk'
import { credentialsOf, verifiedEmail, type Verifier } from './credentials'

export type { VerifiedUser, Verifier } from './credentials'

export const offVerifier: Verifier = { verify: async () => undefined }

/** Local development only: `Authorization: Dev <email>`. */
export const devVerifier: Verifier = {
  verify: async (authorization) => {
    const email = verifiedEmail(credentialsOf(authorization, DEV_AUTH_SCHEME))
    return email === undefined ? undefined : { email }
  },
}

export const createVerifier = (config: AppConfig, log: Logger): Verifier => {
  if (config.clerkFapiHost !== '') {
    return createClerkVerifier({
      host: config.clerkFapiHost,
      isAuthorizedParty: (azp) => isAllowedOrigin(config, azp),
      log,
    })
  }
  if (config.isLocal) {
    log.info('sign-in uses the local Dev scheme: CLERK_PUBLISHABLE_KEY is empty')
    return devVerifier
  }
  log.warn('sign-in is off: CLERK_PUBLISHABLE_KEY is empty')
  return offVerifier
}
