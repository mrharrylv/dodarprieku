// Run with: npm test (node:test, with Node's own type stripping).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clerkLv } from './clerk-lv.ts'

function leaves(node: unknown, path: string): Array<[string, unknown]> {
  if (node !== null && typeof node === 'object') {
    return Object.entries(node).flatMap(([k, v]) => leaves(v, path === '' ? k : `${path}.${k}`))
  }
  return [[path, node]]
}

const entries = leaves(clerkLv, '')

test('locale is lv-LV', () => {
  assert.equal(clerkLv.locale, 'lv-LV')
})

test('every value is a non-empty string', () => {
  for (const [path, value] of entries) {
    assert.equal(typeof value, 'string', `${path} is not a string`)
    assert.ok((value as string).trim().length > 0, `${path} is empty`)
  }
})

test('no em dashes', () => {
  for (const [path, value] of entries) assert.ok(!(value as string).includes('—'), `${path} has an em dash`)
})
