import { describe, it, expect } from 'vitest'

import { sameOriginPath } from './same-origin-path'

const ORIGIN = 'https://dodarprieku.hagroup.lv'

describe('sameOriginPath', () => {
  it.each([
    ['/konts', '/konts'],
    ['/registreties?pieprasit=ausma#/factor-one', '/registreties?pieprasit=ausma#/factor-one'],
    [`${ORIGIN}/konts?x=1`, '/konts?x=1'],
    ['konts', '/konts'],
  ])('keeps %s on this site as %s', (to, path) => {
    expect(sameOriginPath(to, ORIGIN)).toBe(path)
  })

  it.each(['https://accounts.google.com/o/oauth2', '//evil.example/x', 'http://dodarprieku.hagroup.lv/konts'])(
    'sends %s off the router',
    (to) => {
      expect(sameOriginPath(to, ORIGIN)).toBeNull()
    },
  )

  it('refuses what is not a URL at all', () => {
    expect(sameOriginPath('http://[bad', ORIGIN)).toBeNull()
  })
})
