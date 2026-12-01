/**
 * Authorization header -> verified email (deps.auth: Clerk, or the local Dev
 * scheme) -> the ACCOUNT# record, which holds the role and the charity.
 */
import type { Me, Role } from '../../../shared/src/contracts'
import type { AccountRecord } from '../repo/types'
import type { Ctx } from './context'
import { ApiError } from './errors'

/** Signed in with Clerk; `account` only when this email has one here. */
export interface SignedIn {
  readonly email: string
  readonly account?: AccountRecord
}

export interface Session extends SignedIn {
  readonly me: Me
}

/** A session whose account exists (any role-checked session). */
export interface AccountSession extends Session {
  readonly account: AccountRecord
}

export const meOf = (email: string, a: AccountRecord | undefined): Me => ({
  email,
  role: a?.role ?? null,
  ...(a?.charityId ? { charityId: a.charityId } : {}),
})

/** The signed-in person and their account, or undefined when the token is missing or invalid. */
export const readSession = async (ctx: Ctx): Promise<Session | undefined> => {
  const user = await ctx.deps.auth.verify(ctx.req.headers.authorization)
  if (!user) return undefined
  const account = await ctx.deps.repo.getAccount(user.email)
  return { email: user.email, ...(account ? { account } : {}), me: meOf(user.email, account) }
}

/** 401 without a valid token. Registration needs no account, only a verified email. */
export const requireSignedIn = async (ctx: Ctx): Promise<SignedIn> => {
  const session = await readSession(ctx)
  if (!session) throw new ApiError('unauthorized')
  return { email: session.email, ...(session.account ? { account: session.account } : {}) }
}

/** 401 without a valid token; with a role, 403 unless the account has exactly that role. */
export async function requireSession(ctx: Ctx): Promise<Session>
export async function requireSession(ctx: Ctx, role: Role): Promise<AccountSession>
export async function requireSession(ctx: Ctx, role?: Role): Promise<Session> {
  const session = await readSession(ctx)
  if (!session) throw new ApiError('unauthorized')
  if (role && session.account?.role !== role) throw new ApiError('forbidden')
  return session
}

/** A charity session that is tied to a charity id. */
export const requireCharity = async (ctx: Ctx): Promise<AccountSession & { readonly charityId: string }> => {
  const session = await requireSession(ctx, 'charity')
  const charityId = session.account.charityId
  if (!charityId) throw new ApiError('forbidden')
  return { ...session, charityId }
}
