import { describe, it, expect, vi } from 'vitest'

import { LOADING_AUTH, createSiteAuthStore } from './site-auth'

describe('the sign-in store', () => {
  it('holds a value and tells its listeners when it changes, not when it is set again', () => {
    const store = createSiteAuthStore(LOADING_AUTH)
    const listener = vi.fn()
    const unsubscribe = store.subscribe(listener)
    store.set(LOADING_AUTH)
    expect(listener).not.toHaveBeenCalled()
    const signedOut = { ...LOADING_AUTH, status: 'signedOut' as const }
    store.set(signedOut)
    expect(store.get()).toBe(signedOut)
    expect(listener).toHaveBeenCalledOnce()
    unsubscribe()
    store.set(LOADING_AUTH)
    expect(listener).toHaveBeenCalledOnce()
  })

  it('starts as loading, with no token and a sign-out that does nothing', async () => {
    expect(LOADING_AUTH.status).toBe('loading')
    expect(await LOADING_AUTH.getToken()).toBeNull()
    await expect(LOADING_AUTH.signOut()).resolves.toBeUndefined()
    expect((LOADING_AUTH.SignIn as () => null)()).toBeNull()
  })
})
