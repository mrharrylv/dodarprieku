import { describe, expect, it } from 'vitest'
import { parsePublishableKey } from './env'

describe('parsePublishableKey', () => {
  it('accepts test and live keys, trimmed', () => {
    expect(parsePublishableKey('pk_test_Y2xlcmsuZXhhbXBsZS5jb20k')).toBe('pk_test_Y2xlcmsuZXhhbXBsZS5jb20k')
    expect(parsePublishableKey(' pk_live_Y2xlcmsuZG9kYXJwcmlla3UubHYk\n')).toBe('pk_live_Y2xlcmsuZG9kYXJwcmlla3UubHYk')
  })

  it('treats anything else as absent', () => {
    for (const raw of [undefined, '', 'sk_test_abc', 'pk_test_', 'pk_prod_abc', 'pk_test_a b', 42]) {
      expect(parsePublishableKey(raw)).toBeNull()
    }
  })
})
