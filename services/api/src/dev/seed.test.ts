import { describe, expect, it } from 'vitest'
import type { PublicSnapshot } from '../../../shared/src/contracts'
import { createApp } from '../app'
import { silentLogger } from '../log'
import { sniffContentType } from '../domain/upload'
import { call, data } from '../test/helpers'
import { createLocalDeps } from './local'
import { solidPng } from './png'
import { DEV_ADMIN_EMAIL, DEV_CHARITY_EMAIL, seedDev } from './seed'

const seeded = async () => {
  const deps = { ...createLocalDeps({}, () => undefined), log: silentLogger }
  await seedDev(deps)
  return deps
}

describe('dev seed', () => {
  it('publishes six approved charities in six cities, with a shared sponsor', async () => {
    const deps = await seeded()
    const o = await deps.storage.get('data/charities.json')
    const snap = JSON.parse(Buffer.from(o!.body).toString('utf8')) as PublicSnapshot
    expect(snap.charities).toHaveLength(6)
    expect(new Set(snap.charities.map((c) => c.profile.address.city))).toEqual(
      new Set(['Rīga', 'Jelgava', 'Liepāja', 'Daugavpils', 'Valmiera', 'Cēsis']),
    )
    expect(new Set(snap.charities.map((c) => c.profile.category)).size).toBe(6)
    expect(snap.sponsorLeaderboard[0]!.charities).toBeGreaterThanOrEqual(3)
    expect(await deps.repo.listCharities('pending')).toHaveLength(2)
    for (const c of snap.charities) {
      const photo = await deps.storage.get(`media/${c.profile.photos[0]}`)
      expect(sniffContentType(photo!.body)).toBe('image/png')
    }
  })

  it('signs the dev admin and charity in with the local Dev scheme (no Clerk key)', async () => {
    const deps = await seeded()
    const app = createApp(deps)
    const dev = (email: string) => ({ headers: { authorization: `Dev ${email}` } })
    expect(data(await call(app, 'GET', '/admin/charities', dev(DEV_ADMIN_EMAIL)))).toHaveLength(8)
    const view = data(await call(app, 'GET', '/account', dev(DEV_CHARITY_EMAIL)))
    expect(view.stats.pledges).toBe(3)
    expect(view.stats.subscribers).toBe(1)
    expect(data(await call(app, 'GET', '/auth/me', dev('new@example.com')))).toEqual({ email: 'new@example.com', role: null })
  })

  it('uses the real Clerk verifier when CLERK_PUBLISHABLE_KEY is set, and then refuses the Dev scheme', async () => {
    const key = `pk_test_${Buffer.from('happy-fox-1.clerk.accounts.dev$').toString('base64')}`
    const deps = { ...createLocalDeps({ CLERK_PUBLISHABLE_KEY: key }, () => undefined), log: silentLogger }
    expect(deps.config.clerkFapiHost).toBe('happy-fox-1.clerk.accounts.dev')
    expect(await deps.auth.verify(`Dev ${DEV_ADMIN_EMAIL}`)).toBeUndefined()
  })

  it('draws valid PNGs', () => {
    const png = solidPng(2, 2, [1, 2, 3])
    expect(sniffContentType(png)).toBe('image/png')
  })
})
