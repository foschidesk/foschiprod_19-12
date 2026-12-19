import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import type { VercelRequest } from '@vercel/node'
import {
  buildAllowedTurnstileHostnames,
  checkMemoryRateLimit,
  getMemoryRateLimitBucketCount,
  isAllowedOrigin,
  resetMemoryRateLimitBuckets,
  verifyTurnstileToken,
} from '../api/_shared'
import { isSafeStorageKey } from '../api/portal-files'

const ENV_KEYS = [
  'NODE_ENV',
  'VERCEL_ENV',
  'VERCEL_URL',
  'VERCEL_PROJECT_PRODUCTION_URL',
  'SITE_URL',
  'VITE_SITE_URL',
  'ALLOWED_ORIGINS',
  'TURNSTILE_HOSTNAMES',
  'TURNSTILE_SECRET_KEY',
  'TURNSTILE_SECRET',
  'ALLOW_UNCONFIGURED_TURNSTILE_DEV',
] as const

const ORIGINAL_ENV: Record<string, string | undefined> = Object.fromEntries(
  ENV_KEYS.map((k) => [k, process.env[k]])
)

function restoreEnv(): void {
  for (const key of ENV_KEYS) {
    if (ORIGINAL_ENV[key] === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = ORIGINAL_ENV[key]
    }
  }
}

function fakeReq(headers: Record<string, string>): VercelRequest {
  return { headers } as unknown as VercelRequest
}

afterEach(() => {
  restoreEnv()
  resetMemoryRateLimitBuckets()
})

describe('api/_shared security hardening', () => {
  it('evicts expired and oldest buckets without wiping active rate limits', () => {
    const windowMs = 60_000
    const t0 = 1_000_000

    // Fill maxKeys=3 with k1 (expired later), k2 (blocked active), k3 (active)
    assert.equal(checkMemoryRateLimit('k1', 2, windowMs, { maxKeys: 3, now: t0 }).allowed, true)
    assert.equal(checkMemoryRateLimit('k2', 2, windowMs, { maxKeys: 3, now: t0 + 10_000 }).allowed, true)
    assert.equal(checkMemoryRateLimit('k2', 2, windowMs, { maxKeys: 3, now: t0 + 10_001 }).allowed, true)
    assert.equal(checkMemoryRateLimit('k2', 2, windowMs, { maxKeys: 3, now: t0 + 10_002 }).allowed, false)
    assert.equal(checkMemoryRateLimit('k3', 2, windowMs, { maxKeys: 3, now: t0 + 20_000 }).allowed, true)

    // At t0 + 61_000, k1 is expired while k2 and k3 are still valid
    assert.equal(checkMemoryRateLimit('k4', 2, windowMs, { maxKeys: 3, now: t0 + 61_000 }).allowed, true)
    assert.equal(getMemoryRateLimitBucketCount(), 3)

    // k2 MUST still be rate limited (not wiped by a full clear!)
    const k2After = checkMemoryRateLimit('k2', 2, windowMs, { maxKeys: 3, now: t0 + 61_001 })
    assert.equal(k2After.allowed, false)
    assert.equal(k2After.count, 2)

    // Now all 3 keys (k3, k4, k2) are active; inserting k5 evicts LRU (k3), keeping k2
    assert.equal(checkMemoryRateLimit('k5', 2, windowMs, { maxKeys: 3, now: t0 + 61_002 }).allowed, true)
    assert.equal(getMemoryRateLimitBucketCount(), 3)
    assert.equal(checkMemoryRateLimit('k2', 2, windowMs, { maxKeys: 3, now: t0 + 61_003 }).allowed, false)
  })

  it('ignores spoofed X-Forwarded-Host and Host headers in isAllowedOrigin', () => {
    delete process.env.ALLOWED_ORIGINS
    delete process.env.SITE_URL
    delete process.env.VITE_SITE_URL
    delete process.env.VERCEL_URL
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL
    process.env.VERCEL_ENV = 'production'

    const spoofedReq = fakeReq({
      'x-forwarded-host': 'evil.example',
      host: 'evil.example',
      origin: 'https://evil.example',
    })

    assert.equal(isAllowedOrigin(spoofedReq, 'https://evil.example'), false)
    assert.equal(isAllowedOrigin(spoofedReq, 'http://localhost:3000'), false)
    assert.equal(isAllowedOrigin(spoofedReq, 'https://foschidesk.com/'), false)
    assert.equal(isAllowedOrigin(spoofedReq, 'not-a-url'), false)
    assert.equal(isAllowedOrigin(spoofedReq, 'https://foschidesk.com'), true)

    process.env.SITE_URL = 'https://app.foschidesk.example/'
    assert.equal(isAllowedOrigin(spoofedReq, 'https://app.foschidesk.example'), true)
  })

  it('allows localhost origin and Turnstile hostname only outside production runtime', () => {
    delete process.env.TURNSTILE_HOSTNAMES
    delete process.env.VERCEL_ENV
    process.env.NODE_ENV = 'development'

    assert.equal(isAllowedOrigin(fakeReq({}), 'http://localhost:3000'), true)
    assert.equal(buildAllowedTurnstileHostnames().has('localhost'), true)

    process.env.NODE_ENV = 'production'
    assert.equal(isAllowedOrigin(fakeReq({}), 'http://localhost:3000'), false)
    assert.equal(buildAllowedTurnstileHostnames().has('localhost'), false)
  })

  it('builds strict Turnstile hostname allowlist from env vars only', () => {
    process.env.TURNSTILE_HOSTNAMES = 'prod.example.com, www.prod.example.com'
    const hosts = buildAllowedTurnstileHostnames()
    assert.deepEqual(Array.from(hosts).sort(), ['prod.example.com', 'www.prod.example.com'])
  })

  it('fails closed when Turnstile secret is missing in production runtimes', async () => {
    delete process.env.TURNSTILE_SECRET_KEY
    delete process.env.TURNSTILE_SECRET
    delete process.env.VERCEL_ENV
    delete process.env.ALLOW_UNCONFIGURED_TURNSTILE_DEV
    process.env.NODE_ENV = 'production'

    const prodNodeRes = await verifyTurnstileToken('dummy-token-12345')
    assert.equal(prodNodeRes.success, false)
    assert.equal(prodNodeRes.configured, false)

    // Explicit dev bypass must NOT work when VERCEL_ENV=production
    process.env.VERCEL_ENV = 'production'
    process.env.ALLOW_UNCONFIGURED_TURNSTILE_DEV = 'true'
    const vercelProdRes = await verifyTurnstileToken('dummy-token-12345')
    assert.equal(vercelProdRes.success, false)

    // Explicit dev bypass works outside Vercel production
    delete process.env.VERCEL_ENV
    const customStagingRes = await verifyTurnstileToken('dummy-token-12345')
    assert.equal(customStagingRes.success, true)
    assert.equal(customStagingRes.configured, false)

    // Local development passes gracefully when unconfigured
    delete process.env.ALLOW_UNCONFIGURED_TURNSTILE_DEV
    process.env.NODE_ENV = 'development'
    const devRes = await verifyTurnstileToken('dummy-token-12345')
    assert.equal(devRes.success, true)
    assert.equal(devRes.configured, false)
  })
})

describe('api/portal-files storage key validation', () => {
  it('accepts safe project object keys', () => {
    assert.equal(isSafeStorageKey('proj-123/1700000000-abcd1234-manual-v2.pdf'), true)
    assert.equal(isSafeStorageKey('a1b2c3d4/mockup_final.webp'), true)
  })

  it('rejects traversal, encoded traversal, slashes, control bytes, and invalid strings', () => {
    const badKeys = [
      '',
      ' leading-space.pdf',
      'trailing-space.pdf ',
      '../secret.pdf',
      'proj/../other/secret.pdf',
      'proj/%2e%2e/secret.pdf',
      'proj/%252e%252e/secret.pdf',
      '/etc/passwd',
      '%2fetc%2fpasswd',
      'proj\\secret.pdf',
      'proj%5csecret.pdf',
      'proj//double-slash.pdf',
      'proj/file\u0000.pdf',
      'proj/file%00.pdf',
      'proj/%E0%A4%A',
      'a'.repeat(513),
    ]

    for (const key of badKeys) {
      assert.equal(isSafeStorageKey(key), false, `expected key to be rejected: ${JSON.stringify(key)}`)
    }
  })
})
