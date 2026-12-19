import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const FORBIDDEN_CLIENT_ENV_MARKERS = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'TURNSTILE_SECRET_KEY',
  'TURNSTILE_SECRET',
  'UPSTASH_REDIS_REST_TOKEN',
  'GROQ_API_KEY',
  'GEMINI_API_KEY',
]

function verifyMigrations() {
  const legacyDir = path.join(ROOT, 'migrations')
  if (fs.existsSync(legacyDir)) {
    throw new Error('Legacy /migrations directory detected outside supabase/migrations.')
  }

  const migrationsDir = path.join(ROOT, 'supabase', 'migrations')
  if (!fs.existsSync(migrationsDir)) {
    throw new Error('Missing supabase/migrations directory.')
  }

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort()

  if (files.length === 0) {
    throw new Error('No SQL migrations found in supabase/migrations.')
  }

  const prefixes = new Set()
  for (const file of files) {
    const match = /^(\d{3})_/.exec(file)
    if (!match) {
      throw new Error(`Migration "${file}" does not follow NNN_description.sql naming.`)
    }
    if (prefixes.has(match[1])) {
      throw new Error(`Duplicate migration prefix "${match[1]}" (${file}).`)
    }
    prefixes.add(match[1])
  }

  console.log(`[verify:release] Migrations OK (${files.length} SQL files verified).`)
}

function verifyRepoHygiene() {
  const forbiddenRootFiles = ['.env', '.env.local', '.env.production', 'dev-dist', 'prompt_masterr.md']
  for (const rel of forbiddenRootFiles) {
    const full = path.join(ROOT, rel)
    if (fs.existsSync(full)) {
      throw new Error(`Forbidden local/obsolete artifact present in repository root: ${rel}`)
    }
  }

  const reporter = path.join(ROOT, 'public', 'sandbox-error-reporter.js')
  if (fs.existsSync(reporter)) {
    throw new Error('Leftover public/sandbox-error-reporter.js must not ship in production.')
  }

  console.log('[verify:release] Repo hygiene OK (no local env or obsolete artifacts).')
}

const FORBIDDEN_SECRET_PATTERNS = [
  { label: 'Google API Key literal', regex: /AIza[0-9A-Za-z_-]{35}/ },
  { label: 'Groq API Key literal', regex: /gsk_[0-9A-Za-z]{20,}/ },
  { label: 'Hardcoded Turnstile site key', regex: /0x4[A-Za-z0-9_-]{18,}/ },
  { label: 'Supabase access token literal', regex: /sbp_[0-9A-Za-z]{20,}/ },
  { label: 'Exposed VITE server secret', regex: /VITE_[A-Z0-9_]*(SERVICE_ROLE|SECRET_KEY|GROQ_API_KEY|GEMINI_API_KEY)/ },
]

function verifySourceSafety() {
  const srcDir = path.join(ROOT, 'src')
  if (!fs.existsSync(srcDir)) return

  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(full)
      } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
        const content = fs.readFileSync(full, 'utf8')
        if (content.includes('dangerouslySetInnerHTML')) {
          throw new Error(`Unsafe dangerouslySetInnerHTML usage found in ${path.relative(ROOT, full)}.`)
        }
      }
    }
  }

  walk(srcDir)
  console.log('[verify:release] Source safety OK (no dangerouslySetInnerHTML in src/).')
}

function verifyDistBundle() {
  const distAssets = path.join(ROOT, 'dist', 'assets')
  if (!fs.existsSync(distAssets)) {
    console.log('[verify:release] dist/assets not present yet; skipping bundle secret scan.')
    return
  }

  const jsFiles = fs.readdirSync(distAssets).filter((f) => f.endsWith('.js'))
  for (const file of jsFiles) {
    const content = fs.readFileSync(path.join(distAssets, file), 'utf8')
    for (const marker of FORBIDDEN_CLIENT_ENV_MARKERS) {
      if (content.includes(marker)) {
        throw new Error(`Potential server secret reference "${marker}" found in client bundle ${file}.`)
      }
    }
    for (const pattern of FORBIDDEN_SECRET_PATTERNS) {
      if (pattern.regex.test(content)) {
        throw new Error(`Potential ${pattern.label} found in client bundle ${file}.`)
      }
    }
  }

  console.log(`[verify:release] Client bundle scan OK (${jsFiles.length} JS assets clean).`)
}

verifyMigrations()
verifyRepoHygiene()
verifySourceSafety()
verifyDistBundle()
