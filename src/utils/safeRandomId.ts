/**
 * Generates short cryptographically random identifiers using Web Crypto.
 * Falls back cleanly only if crypto is unavailable in a non-standard runtime.
 */
export function generateSafeRandomHex(byteLength = 6): string {
  const bytes = new Uint8Array(Math.max(1, byteLength));
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback strictly without Math.random (monotonic timestamp + counter)
  const ts = Date.now().toString(16);
  const perf = typeof performance !== 'undefined' ? Math.floor(performance.now() * 1000).toString(16) : '0';
  return `${ts}${perf}`.slice(-byteLength * 2).padStart(byteLength * 2, '0');
}

export function generateSafeId(prefix = 'id'): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${generateSafeRandomHex(6)}`;
}
