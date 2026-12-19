import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { sanitizeHttpUrl } from './safeUrl'
import { escapeCsvCell } from './csvExport'
import { validateStrongPassword } from './passwordPolicy'
import { formatPhoneNumber } from './phoneFormatter'

describe('safeUrl', () => {
  it('allows explicit http and https URLs only', () => {
    assert.equal(sanitizeHttpUrl('https://foschidesk.com/blog'), 'https://foschidesk.com/blog')
    assert.equal(sanitizeHttpUrl('http://localhost:3000/test'), 'http://localhost:3000/test')
  })

  it('rejects dangerous and malformed schemes', () => {
    assert.equal(sanitizeHttpUrl('javascript:alert(1)'), null)
    assert.equal(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>'), null)
    assert.equal(sanitizeHttpUrl('vbscript:msgbox(1)'), null)
    assert.equal(sanitizeHttpUrl('//evil.example/path'), null)
    assert.equal(sanitizeHttpUrl('not-a-url'), null)
    assert.equal(sanitizeHttpUrl(''), null)
    assert.equal(sanitizeHttpUrl(null), null)
  })
})

describe('escapeCsvCell', () => {
  it('neutralizes spreadsheet formula injection prefixes', () => {
    assert.equal(escapeCsvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`)
    assert.equal(escapeCsvCell('+cmd|calc'), `"'+cmd|calc"`)
    assert.equal(escapeCsvCell('-1+1'), `"'-1+1"`)
    assert.equal(escapeCsvCell('@evil'), `"'@evil"`)
  })

  it('escapes quotes and flattens newlines by default', () => {
    assert.equal(escapeCsvCell('Hola "mundo"\nlinea 2'), `"Hola ""mundo"" linea 2"`)
    assert.equal(escapeCsvCell(null), `""`)
  })
})

describe('validateStrongPassword', () => {
  it('accepts passwords meeting all admin requirements', () => {
    const res = validateStrongPassword('Foschi!2026')
    assert.equal(res.valid, true)
  })

  it('rejects short, weak, or edge-spaced passwords', () => {
    assert.equal(validateStrongPassword('Short!1').valid, false)
    assert.equal(validateStrongPassword('alllowercase1!').valid, false)
    assert.equal(validateStrongPassword('NoSymbol12345').valid, false)
    assert.equal(validateStrongPassword(' Foschi!2026 ').valid, false)
  })
})

describe('formatPhoneNumber', () => {
  it('formats Argentina WhatsApp and US phone numbers cleanly', () => {
    assert.equal(formatPhoneNumber('+5491112345678'), '+54 9 11 1234-5678')
    assert.equal(formatPhoneNumber('+14155551234'), '+1 (415) 555-1234')
    assert.equal(formatPhoneNumber('1112345678'), '11 1234-5678')
    assert.equal(formatPhoneNumber(''), '')
  })
})
