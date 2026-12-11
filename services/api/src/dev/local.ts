/** In-memory Deps for the dev server: same handlers, no AWS. */
import { randomUUID } from 'node:crypto'
import { createVerifier } from '../auth/verifier'
import { loadConfig } from '../config'
import type { Deps } from '../deps'
import { createLogger, type LogSink } from '../log'
import { createMemoryMailer } from '../mail/mailers'
import type { Email } from '../mail/types'
import { createMemoryRepository } from '../repo/memory'
import { createMemoryStorage, type MemoryStorage } from '../storage/memory'

export const LOCAL_IP_HASH_KEY = 'local-dev-ip-hash-key-not-for-production'

export interface LocalDeps extends Deps {
  readonly storage: MemoryStorage
}

export const createLocalDeps = (
  env: Readonly<Record<string, string | undefined>>,
  printEmail: (email: Email) => void,
  sink?: LogSink,
): LocalDeps => {
  const config = loadConfig({
    TABLE_NAME: 'local',
    MEDIA_BUCKET: 'local',
    PUBLIC_ORIGIN: env.PUBLIC_ORIGIN ?? 'http://localhost:5173',
    ADMIN_ORIGIN: env.ADMIN_ORIGIN ?? 'http://localhost:5174',
    MAIL_FROM: 'Dod ar prieku <info@hagroup.lv>',
    SESSION_SECRET_PARAM: 'local',
    ADMIN_NOTIFY_EMAIL_PARAM: '',
    ENVIRONMENT: 'local',
    // Set: real Clerk sign-in (the dev instance's key). Empty: the Dev scheme.
    CLERK_PUBLISHABLE_KEY: env.CLERK_PUBLISHABLE_KEY ?? '',
  })
  const log = createLogger({ service: 'dodarprieku-api', environment: 'local' }, sink)
  return {
    repo: createMemoryRepository(),
    storage: createMemoryStorage(),
    mailer: createMemoryMailer(printEmail),
    config,
    secrets: { ipHashKey: LOCAL_IP_HASH_KEY, adminNotifyEmail: 'admin@example.com' },
    now: () => new Date(),
    uuid: randomUUID,
    log,
    auth: createVerifier(config, log),
  }
}
