import { afterEach, describe, it, expect, vi } from 'vitest'

import { authorizationHeader, bearer, devAuthorization, setAuthorizationProvider } from './auth-header'

describe('authorizationHeader', () => {
  afterEach(() => {
    setAuthorizationProvider(null)
  })

  it('is null with no provider registered', async () => {
    expect(await authorizationHeader()).toBeNull()
  })

  it("returns the provider's header value", async () => {
    setAuthorizationProvider(async () => 'Bearer abc')
    expect(await authorizationHeader()).toBe('Bearer abc')
  })

  it('treats an empty value as no session', async () => {
    setAuthorizationProvider(async () => '  ')
    expect(await authorizationHeader()).toBeNull()
    setAuthorizationProvider(async () => null)
    expect(await authorizationHeader()).toBeNull()
  })

  it('treats a provider that throws as no session, and warns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    setAuthorizationProvider(() => Promise.reject(new Error('offline')))
    expect(await authorizationHeader()).toBeNull()
    expect(warn).toHaveBeenCalledOnce()
  })

  it('removes only its own provider', async () => {
    const removeFirst = setAuthorizationProvider(async () => 'Bearer one')
    setAuthorizationProvider(async () => 'Bearer two')
    removeFirst()
    expect(await authorizationHeader()).toBe('Bearer two')
    const removeSecond = setAuthorizationProvider(async () => 'Bearer three')
    removeSecond()
    expect(await authorizationHeader()).toBeNull()
  })
})

describe('header values', () => {
  it('builds a Bearer header from a token, and nothing from none', () => {
    expect(bearer('jwt')).toBe('Bearer jwt')
    expect(bearer(null)).toBeNull()
    expect(bearer(undefined)).toBeNull()
    expect(bearer('')).toBeNull()
  })

  it('builds the dev scheme the local API accepts', () => {
    expect(devAuthorization('anna@ulubele.lv')).toBe('Dev anna@ulubele.lv')
  })
})
