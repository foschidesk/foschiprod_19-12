import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { generateSafeId, generateSafeRandomHex } from '../src/utils/safeRandomId.ts'

describe('safeRandomId', () => {
  it('generates lowercase hex strings of requested byte length', () => {
    const token = generateSafeRandomHex(8)
    assert.equal(token.length, 16)
    assert.match(token, /^[0-9a-f]{16}$/)
  })

  it('clamps zero or negative byte lengths to at least 1 byte', () => {
    const token = generateSafeRandomHex(0)
    assert.equal(token.length, 2)
    assert.match(token, /^[0-9a-f]{2}$/)
  })

  it('generates unique prefixed identifiers', () => {
    const ids = new Set<string>()
    for (let i = 0; i < 50; i += 1) {
      const id = generateSafeId('toast')
      assert.ok(id.startsWith('toast-'))
      ids.add(id)
    }
    assert.equal(ids.size, 50)
  })
})
