import { describe, it, expect, vi } from 'vitest'

import { hasClerk, parseClerkPublishableKey } from './env'

describe('parseClerkPublishableKey', () => {
  it.each(['pk_test_Y2xlcmsuZXhhbXBsZS5jb20k', 'pk_live_Y2xlcmsuZG9kYXJwcmlla3UubHYk', '  pk_test_abc=  '])(
    'accepts %s, trimmed',
    (raw) => {
      expect(parseClerkPublishableKey(raw)).toBe(raw.trim())
    },
  )

  it('treats nothing as off, quietly', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(parseClerkPublishableKey(undefined)).toBeNull()
    expect(parseClerkPublishableKey('')).toBeNull()
    expect(parseClerkPublishableKey('   ')).toBeNull()
    expect(error).not.toHaveBeenCalled()
  })

  it.each(['sk_test_abc', 'pk_prod_abc', 'pk_test_', 'pk_test_a b', 'pk_live_<script>'])('refuses %s, and says so without echoing it', (raw) => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(parseClerkPublishableKey(raw)).toBeNull()
    expect(error).toHaveBeenCalledOnce()
    expect(String(error.mock.calls[0]?.[0])).not.toContain(raw)
  })
})

describe('hasClerk', () => {
  it('is true exactly when a key was configured', () => {
    expect(hasClerk({ clerkPublishableKey: 'pk_test_abc' })).toBe(true)
    expect(hasClerk({ clerkPublishableKey: null })).toBe(false)
  })
})
