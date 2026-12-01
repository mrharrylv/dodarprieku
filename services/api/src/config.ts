/**
 * Configuration from the environment, validated once at cold start. A Lambda
 * with a missing or malformed value fails loudly on its first invocation
 * instead of half-working.
 */

export interface AppConfig {
  readonly tableName: string
  readonly mediaBucket: string
  readonly publicOrigin: string
  readonly adminOrigin: string
  readonly mailFrom: string
  /**
   * SSM SecureString: the HMAC key for hashing client IPs in rate limits. The
   * parameter kept its old "session secret" name so the infrastructure did not
   * have to change when sessions moved to Clerk.
   */
  readonly sessionSecretParam: string
  /** Empty when no admin notifications are wanted. */
  readonly adminNotifyEmailParam: string
  readonly environment: string
  /**
   * The header CloudFront adds to every /api request (lower case) and its
   * secret value. The execute-api URL is public; without the header a
   * request went around the edge. Both empty only locally.
   */
  readonly originVerifyHeader: string
  readonly originVerifySecret: string
  /** Plain-http local development: localhost origins are allowed, and so is the Dev sign-in scheme without a Clerk key. */
  readonly isLocal: boolean
  /** Clerk's publishable key (public). Empty: sign-in is off (or the Dev scheme, locally). */
  readonly clerkPublishableKey: string
  /** The Clerk Frontend API host the key names, e.g. "clerk.example.com"; empty without a key. */
  readonly clerkFapiHost: string
}

export class ConfigError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(`Invalid configuration: ${problems.join('; ')}`)
    this.name = 'ConfigError'
  }
}

type Env = Readonly<Record<string, string | undefined>>

const LOCAL_ENVIRONMENT = 'local'

const isOrigin = (v: string, allowHttp: boolean): boolean => {
  try {
    const u = new URL(v)
    const okProtocol = u.protocol === 'https:' || (allowHttp && u.protocol === 'http:')
    return okProtocol && u.origin === v
  } catch {
    return false
  }
}

const PUBLISHABLE_KEY_RE = /^pk_(test|live)_([A-Za-z0-9+/=_-]+)$/
const HOST_RE = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i

/**
 * The Frontend API host inside a Clerk publishable key: `pk_test_` or `pk_live_`
 * followed by base64(host + "$"). Undefined for anything else.
 */
export const clerkFapiHostOf = (key: string): string | undefined => {
  const m = PUBLISHABLE_KEY_RE.exec(key)
  if (!m) return undefined
  const decoded = Buffer.from(m[2]!, 'base64').toString('utf8')
  if (!decoded.endsWith('$')) return undefined
  const host = decoded.slice(0, -1)
  return HOST_RE.test(host) ? host.toLowerCase() : undefined
}

export const loadConfig = (env: Env): AppConfig => {
  const problems: string[] = []
  const read = (name: string, required = true): string => {
    const v = (env[name] ?? '').trim()
    if (required && v === '') problems.push(`${name} is required`)
    return v
  }
  const environment = read('ENVIRONMENT')
  const isLocal = environment === LOCAL_ENVIRONMENT
  const clerkPublishableKey = read('CLERK_PUBLISHABLE_KEY', false)
  const clerkFapiHost = clerkPublishableKey === '' ? '' : clerkFapiHostOf(clerkPublishableKey)
  if (clerkFapiHost === undefined) {
    problems.push('CLERK_PUBLISHABLE_KEY must be pk_test_ or pk_live_ followed by base64 of the Frontend API host and "$"')
  }
  const config: AppConfig = {
    tableName: read('TABLE_NAME'),
    mediaBucket: read('MEDIA_BUCKET'),
    publicOrigin: read('PUBLIC_ORIGIN'),
    adminOrigin: read('ADMIN_ORIGIN'),
    mailFrom: read('MAIL_FROM'),
    sessionSecretParam: read('SESSION_SECRET_PARAM'),
    adminNotifyEmailParam: read('ADMIN_NOTIFY_EMAIL_PARAM', false),
    environment,
    originVerifyHeader: read('ORIGIN_VERIFY_HEADER', !isLocal).toLowerCase(),
    originVerifySecret: read('ORIGIN_VERIFY_SECRET', !isLocal),
    isLocal,
    clerkPublishableKey,
    clerkFapiHost: clerkFapiHost ?? '',
  }
  for (const name of ['publicOrigin', 'adminOrigin'] as const) {
    if (config[name] !== '' && !isOrigin(config[name], isLocal)) problems.push(`${name} must be an https origin`)
  }
  if (config.mailFrom !== '' && !/@/.test(config.mailFrom)) problems.push('MAIL_FROM must contain an address')
  if (problems.length > 0) throw new ConfigError(problems)
  return config
}

/** "Dod ar prieku <info@hagroup.lv>" -> "info@hagroup.lv". */
export const addressOf = (mailFrom: string): string => {
  const m = /<([^>]+)>/.exec(mailFrom)
  return (m?.[1] ?? mailFrom).trim()
}

/** Origins a browser request may come from. */
export const isAllowedOrigin = (config: AppConfig, origin: string): boolean => {
  if (origin === config.publicOrigin || origin === config.adminOrigin) return true
  return config.isLocal && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
}
