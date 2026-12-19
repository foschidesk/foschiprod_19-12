import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  computePortalTokenStats,
  PORTAL_TOKEN_EXPIRING_SOON_MS,
} from '../src/utils/portalTokenStats'
import { validateProjectFileSignature } from '../src/services/projectService'

describe('portalTokenStats', () => {
  it('separates legacy tokens without expiry from active tokens', () => {
    const now = Date.parse('2026-12-19T12:00:00.000Z')
    const soonIso = new Date(now + 5 * 24 * 60 * 60 * 1000).toISOString()
    const exactSoonIso = new Date(now + PORTAL_TOKEN_EXPIRING_SOON_MS).toISOString()
    const activeIso = new Date(now + 45 * 24 * 60 * 60 * 1000).toISOString()
    const expiredIso = new Date(now - 1000).toISOString()
    const exactNowIso = new Date(now).toISOString()

    const stats = computePortalTokenStats(
      [
        { client_token: 'tok-active', client_token_expires_at: activeIso },
        { client_token: 'tok-soon', client_token_expires_at: soonIso },
        { client_token: 'tok-soon-boundary', client_token_expires_at: exactSoonIso },
        { client_token: 'tok-expired', client_token_expires_at: expiredIso },
        { client_token: 'tok-expired-now', client_token_expires_at: exactNowIso },
        { client_token: 'tok-legacy-null', client_token_expires_at: null },
        { client_token: 'tok-legacy-empty', client_token_expires_at: '   ' },
        { client_token: 'tok-legacy-invalid', client_token_expires_at: 'not-a-date' },
        { client_token: null, client_token_expires_at: activeIso },
        { client_token: '   ', client_token_expires_at: null },
      ],
      now
    )

    assert.deepEqual(stats, {
      active: 1,
      expiringSoon: 2,
      expired: 2,
      legacyNoExpiry: 3,
      missing: 2,
    })
  })

  it('returns zeroes for an empty project list', () => {
    assert.deepEqual(computePortalTokenStats([]), {
      active: 0,
      expiringSoon: 0,
      expired: 0,
      legacyNoExpiry: 0,
      missing: 0,
    })
  })
})

describe('validateProjectFileSignature fail-closed behavior', () => {
  it('rejects files when reading the binary header throws an error', async () => {
    const throwingFile = {
      name: 'report.pdf',
      size: 1024,
      slice() {
        return {
          async arrayBuffer() {
            throw new Error('disk read error')
          },
        }
      },
    } as unknown as File

    const result = await validateProjectFileSignature(throwingFile)
    assert.equal(result.valid, false)
    assert.ok(result.error && result.error.length > 0)
  })

  it('accepts a valid PNG signature and blocks disguised HTML/SVG content', async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    const validPng = new File([pngBytes], 'mockup.png', { type: 'image/png' })
    const validRes = await validateProjectFileSignature(validPng)
    assert.equal(validRes.valid, true)

    const disguisedHtml = new File(['<!doctype html><script>alert(1)</script>'], 'notes.txt', {
      type: 'text/plain',
    })
    const htmlRes = await validateProjectFileSignature(disguisedHtml)
    assert.equal(htmlRes.valid, false)
  })
})
