/**
 * Who am I. Signing in, out and every password flow belong to Clerk now; the
 * API only verifies the session token (http/auth.ts).
 */
import { requireSession } from '../http/auth'
import { ok, type Handler } from '../http/context'
import { maskEmail } from '../log'

/**
 * Any signed-in Clerk user; `role` is null when the email has no account here.
 * The first call for an account records `firstSignInAt`, which the admin
 * portal shows as "account active".
 */
export const getMe: Handler = async (ctx) => {
  const session = await requireSession(ctx)
  const { account } = session
  if (account && account.firstSignInAt === undefined) {
    await ctx.deps.repo.putAccount({ ...account, firstSignInAt: ctx.deps.now().toISOString() })
    ctx.log.info('first sign-in', { email: maskEmail(account.email), role: account.role })
  }
  return ok(session.me)
}
