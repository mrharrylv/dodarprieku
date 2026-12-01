import { describe, it, expect, vi } from 'vitest'

import { addSignInSlot, signInSlots, subscribeSignInSlots } from './clerk-slots'

describe('the sign-in slots', () => {
  it('registers and removes places, telling its listeners each time', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeSignInSlots(listener)
    const a = document.createElement('div')
    const b = document.createElement('div')
    const removeA = addSignInSlot(a, '/konts')
    const removeB = addSignInSlot(b, '/registreties?pieprasit=x')
    expect(signInSlots().map((slot) => [slot.node, slot.back])).toEqual([
      [a, '/konts'],
      [b, '/registreties?pieprasit=x'],
    ])
    expect(new Set(signInSlots().map((slot) => slot.id)).size).toBe(2)
    removeA()
    expect(signInSlots().map((slot) => slot.node)).toEqual([b])
    unsubscribe()
    removeB()
    expect(signInSlots()).toEqual([])
    expect(listener).toHaveBeenCalledTimes(3)
  })
})
