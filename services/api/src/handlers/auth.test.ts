import { describe, expect, it } from 'vitest'
import { asAdmin, asCharity, call, data, errorOf, putAccount, world } from '../test/helpers'

describe('GET /auth/me', () => {
  it('answers for an account with its role and charity', async () => {
    const w = world()
    const { token } = await asCharity(w)
    expect(data(await call(w.app, 'GET', '/auth/me', { token }))).toEqual({
      email: 'owner@kepa.example.com', role: 'charity', charityId: 'c1',
    })
    const admin = await asAdmin(w)
    expect(data(await call(w.app, 'GET', '/auth/me', { token: admin }))).toEqual({ email: 'admin@hagroup.lv', role: 'admin' })
  })

  it('answers role null for a Clerk user with no account here, and writes nothing', async () => {
    const w = world()
    expect(data(await call(w.app, 'GET', '/auth/me', { token: 'New@B.lv' }))).toEqual({ email: 'new@b.lv', role: null })
    expect(await w.deps.repo.getAccount('new@b.lv')).toBeUndefined()
  })

  it('is 401 without a token or with one the verifier refuses', async () => {
    const w = world()
    expect(errorOf(await call(w.app, 'GET', '/auth/me'))).toEqual({ status: 401, error: 'unauthorized' })
    expect(errorOf(await call(w.app, 'GET', '/auth/me', { token: 'garbage' })).status).toBe(401)
    expect(errorOf(await call(w.app, 'GET', '/auth/me', { headers: { authorization: 'Dev admin@hagroup.lv' } })).status).toBe(401)
  })

  it('records the first sign-in once and never moves it', async () => {
    const w = world()
    await putAccount(w.deps, { email: 'a@b.lv', role: 'charity', charityId: 'c1' })
    data(await call(w.app, 'GET', '/auth/me', { token: 'a@b.lv' }))
    expect((await w.deps.repo.getAccount('a@b.lv'))?.firstSignInAt).toBe('2026-11-25T10:00:00.000Z')
    w.deps.setNow('2026-12-01T09:00:00.000Z')
    data(await call(w.app, 'GET', '/auth/me', { token: 'a@b.lv' }))
    const account = await w.deps.repo.getAccount('a@b.lv')
    expect(account).toMatchObject({ firstSignInAt: '2026-11-25T10:00:00.000Z', role: 'charity', charityId: 'c1' })
    expect(w.deps.logs.filter((l) => l.includes('first sign-in'))).toHaveLength(1)
  })

  it('has no login, logout, set-password or forgot endpoints any more', async () => {
    const w = world()
    for (const path of ['/auth/login', '/auth/logout', '/auth/set-password', '/auth/forgot']) {
      expect(errorOf(await call(w.app, 'POST', path, { body: {} })).status).toBe(404)
    }
  })
})

describe('role checks', () => {
  it('admin routes: 401 signed out, 403 for a charity or a Clerk user without an account', async () => {
    const w = world()
    const { token } = await asCharity(w)
    expect(errorOf(await call(w.app, 'GET', '/admin/charities')).status).toBe(401)
    expect(errorOf(await call(w.app, 'GET', '/admin/charities', { token })).status).toBe(403)
    expect(errorOf(await call(w.app, 'GET', '/admin/charities', { token: 'stranger@b.lv' })).status).toBe(403)
    expect(data(await call(w.app, 'GET', '/admin/charities', { token: await asAdmin(w) }))).toHaveLength(1)
  })

  it('charity routes: 403 for a Clerk user without an account', async () => {
    const w = world()
    expect(errorOf(await call(w.app, 'GET', '/account', { token: 'stranger@b.lv' })).status).toBe(403)
  })
})
