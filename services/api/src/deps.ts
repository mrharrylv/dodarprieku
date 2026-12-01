/** What every handler is given. Built once per container (index.ts) or per test. */
import type { Verifier } from './auth/verifier'
import type { AppConfig } from './config'
import type { Logger } from './log'
import type { Mailer } from './mail/types'
import type { Links } from './mail/templates'
import { addressOf } from './config'
import type { Repository } from './repo/types'
import type { Secrets } from './secrets'
import type { Storage } from './storage/types'

export interface Deps {
  readonly repo: Repository
  readonly storage: Storage
  readonly mailer: Mailer
  readonly config: AppConfig
  readonly secrets: Secrets
  readonly now: () => Date
  /** Random v4 UUIDs; injectable so tests can predict ids. */
  readonly uuid: () => string
  readonly log: Logger
  /** The Authorization header -> a verified email (Clerk, or the local Dev scheme). */
  readonly auth: Verifier
}

export const linksOf = (config: AppConfig): Links => ({
  publicOrigin: config.publicOrigin,
  adminOrigin: config.adminOrigin,
  contactEmail: addressOf(config.mailFrom),
})
