import { afterEach, describe, it, expect, vi } from 'vitest'

import { DEV_SESSION_KEY, devEmail, devSignIn, devSignOut, resetDevSession, subscribeDevSession } from './dev-session'

describe('the dev server sign-in session', () => {
  afterEach(() => {
    resetDevSession()
    window.sessionStorage.clear()
  })

  it('starts signed out', () => {
    expect(devEmail()).toBeNull()
  })

  it('signs in with a valid address, normalised, and tells its listeners', () => {
    const listener = vi.fn()
    subscribeDevSession(listener)
    expect(devSignIn('  Anna@Ulubele.LV ')).toBe(true)
    expect(devEmail()).toBe('anna@ulubele.lv')
    expect(window.sessionStorage.getItem(DEV_SESSION_KEY)).toBe('anna@ulubele.lv')
    expect(listener).toHaveBeenCalledOnce()
  })

  it('refuses an address that is not one', () => {
    expect(devSignIn('nav-epasts')).toBe(false)
    expect(devEmail()).toBeNull()
  })

  it('reads the address back after a reload, and ignores one that is not valid', () => {
    window.sessionStorage.setItem(DEV_SESSION_KEY, 'a@b.lv')
    expect(devEmail()).toBe('a@b.lv')
    resetDevSession()
    window.sessionStorage.setItem(DEV_SESSION_KEY, 'nonsense')
    expect(devEmail()).toBeNull()
  })

  it('signs out, and a removed listener hears nothing', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeDevSession(listener)
    devSignIn('a@b.lv')
    unsubscribe()
    devSignOut()
    expect(devEmail()).toBeNull()
    expect(window.sessionStorage.getItem(DEV_SESSION_KEY)).toBeNull()
    expect(listener).toHaveBeenCalledOnce()
  })

  it('works for the page when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(devEmail()).toBeNull()
    expect(devSignIn('a@b.lv')).toBe(true)
    expect(devEmail()).toBe('a@b.lv')
    expect(() => devSignOut()).not.toThrow()
    expect(devEmail()).toBeNull()
  })
})
