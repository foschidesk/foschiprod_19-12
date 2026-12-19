# Security Summary

**Reviewed Files**: 24 (full repo hygiene, auth/Turnstile flow, headers, dependencies, and build pipeline)
**Issues Resolved**: 6 (plus 1 build-tooling dependency follow-up)

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Hardcoded Anti-Bot Site Key | `src/components/TurnstileWidget.tsx` | `25` | A hardcoded fallback Cloudflare Turnstile site key (`DEFAULT_TURNSTILE_SITE_KEY`) shipped in client source code, causing clones/forks and local dev to fire challenges against someone else's domain configuration. | Medium | Fixed | Removed the hardcoded fallback so `VITE_TURNSTILE_SITE_KEY` is read strictly from environment variables, and added a guard in `scripts/verify-release.mjs` to block future hardcoded site keys. |
| Turnstile Action Mismatch on Password Reset Resend | `src/components/auth/LoginView.tsx` | `792` | Clicking "Reenviar código" inside the code-entry step invoked `handleRequestReset` directly while the active Turnstile widget carried the `admin_password_confirm` action instead of `admin_password_reset`. | Medium | Fixed | Updated the button to return to the `forgot_password` step (`switchMode('forgot_password')`) so users complete a fresh Turnstile challenge matching the reset-request action. |
| Cross-Origin Error Broadcast Script | `public/sandbox-error-reporter.js`, `index.html` | `10`–`24` (`sandbox-error-reporter.js`), `79` (`index.html`) | A leftover preview helper forwarded runtime error messages, filenames, and stack traces to any parent frame via `window.parent.postMessage(..., "*")`. | Medium | Fixed | Deleted `public/sandbox-error-reporter.js`, removed its `<script>` tag from `index.html`, and added a release check rejecting its reintroduction. |
| Missing Clickjacking Headers on Production Hosting | `vercel.json` | `38`–`43` | Vercel production CSP omitted `frame-ancestors` and did not emit `X-Frame-Options: DENY` on HTML routes. | Medium | Fixed | Added `frame-ancestors 'none'` to the CSP header and `X-Frame-Options: DENY` in `vercel.json` production headers. |
| Obsolete & Unsafe Repo Artifacts / Git Hygiene | `prompt_masterr.md`, `dev-dist/`, `src/components/DatabaseInitializer.tsx`, `src/hooks/useDatabaseInit.ts`, `.gitignore` | Root / `src/` | An outdated TechBridge/InsForge prompt file recommending browser API keys, a generated `dev-dist/` PWA cache, and two unused legacy database files remained in the repo; `.gitignore` did not exclude `dev-dist/`, `.aistudio/`, `.playwright-cli/`, `.vercel/`, `.supabase/`, or certificate/key files (`*.pem`, `*.key`). | Low | Fixed | Removed obsolete/unused files, hardened `.gitignore`, and extended `scripts/verify-release.mjs` to verify no local `.env*` or obsolete artifacts remain. |
| Dependency Cleanup & `ajv` Override | `package.json`, `bun.lock` | `13`–`42` | Unused `uuid` / `@types/uuid` were installed, `@types/node` and `@vercel/node` lived in `dependencies`, and `bun audit` flagged `ajv@8.6.3` (`<8.18.0`, ReDoS with `$data`). | Moderate | Fixed | Removed `uuid` / `@types/uuid`, moved `@types/node` and `@vercel/node` to `devDependencies`, updated patch versions (`@supabase/supabase-js` `2.120.1`, `react-router-dom` `7.18.8`, `@types/node` `26.6.12`, `@types/react` `18.3.33`), and added `"ajv": "8.18.0"` override. |
| Remaining Build-Tooling Advisories | `package.json` (`@vercel/node`, `vite-plugin-pwa`) | `devDependencies` | `bun audit` still reports 4 moderate advisories strictly in transitive build/dev tooling (`glob@11.1.0, 14.0.9` and `minimatch@3.1.5, 5.1.9, 10.2.6, 11.0.19`). None ship in the browser bundle. | Low | Needs Follow-Up | Track upstream updates to `@vercel/node` and `vite-plugin-pwa` / `workbox-build`; avoid unverified cross-major overrides that could break bundling. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `api/_shared.ts`, `api/ai-proxy.ts`, `.env.example`, `.gitignore`, `scripts/verify-release.mjs` | Server secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `TURNSTILE_SECRET_KEY`, `UPSTASH_REDIS_REST_TOKEN`) stay exclusively in server `process.env`; build scan verifies none appear in `dist/assets/*.js`. |
| Admin Authentication & Turnstile | `src/components/TurnstileWidget.tsx`, `src/components/auth/LoginView.tsx`, `src/components/admin/AdminSecurityPanel.tsx`, `src/context/AuthContext.tsx`, `api/_shared.ts` | Turnstile is strictly env-driven (`VITE_TURNSTILE_SITE_KEY`), fails closed in Vercel production when `TURNSTILE_SECRET_KEY` is missing, enforces matching action names across login/reset/confirm flows, displays configuration status inside `AdminSecurityPanel`, and pairs with fail-closed server-verified AAL2 MFA checks. |
| Safe Rendering & Production Headers | `src/`, `vercel.json`, `index.html` | UI and Blog Markdown preview render via React text nodes without `dangerouslySetInnerHTML`, `innerHTML`, or `eval`; `vercel.json` sets strict CSP with `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security`. |
| Parameterized Queries & Access Control | `api/portal-files.ts`, `api/public-submit.ts`, `src/services/backend.ts`, `supabase/migrations/011`–`019` | Supabase PostgREST/RPC calls use structured filters and Zod schemas; `blogService.updateArticle` enforces an explicit column allowlist; `public/robots.txt` and `public/sitemap.xml` are generated from env-driven URLs at build time. |

---

## PoC Verification

### Cross-Origin Stack Trace Leak via `sandbox-error-reporter.js`

#### Summary
| Field | Value |
|---|---|
| Issue Type | Cross-Origin Information Disclosure via `postMessage` |
| Impact | Medium |
| Affected File | `public/sandbox-error-reporter.js:10`, `index.html:79` |
| Test Scenario | Embedding the site inside a third-party page and triggering a runtime error in the window |

#### How It Was Fixed
Removed the leftover sandbox error-forwarding script and its `<script>` include from `index.html`, and added `frame-ancestors 'none'` + `X-Frame-Options: DENY` in `vercel.json`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Third-party page attempts to load the production site in an `<iframe>` | Browser enforces `frame-ancestors 'none'` and `X-Frame-Options: DENY` |
| 2 | Even if framed elsewhere, `index.html` no longer loads `/sandbox-error-reporter.js` | No `window.parent.postMessage(..., "*")` handler exists |
| 3 | `npm run verify:release` inspects `public/` and `dist/` | Build fails automatically if the file or script is ever reintroduced |

#### Conclusion
**Fix Verified** - Stack traces and runtime error metadata can no longer be broadcast to an arbitrary parent origin.

### Hardcoded Turnstile Site Key & Action Mismatch

#### Summary
| Field | Value |
|---|---|
| Issue Type | Hardcoded Environment Key & Anti-Bot Action Mismatch |
| Impact | Medium |
| Affected File | `src/components/TurnstileWidget.tsx:25`, `src/components/auth/LoginView.tsx:792` |
| Test Scenario | Cloning the repo without `VITE_TURNSTILE_SITE_KEY` set, or clicking "Solicitar nuevo código" on the password-reset code screen |

#### How It Was Fixed
Removed `DEFAULT_TURNSTILE_SITE_KEY` so Turnstile only initializes when `VITE_TURNSTILE_SITE_KEY` is explicitly provided, updated `LoginView.tsx` so requesting a new code returns to the `forgot_password` step with the `admin_password_reset` action, and added a status card in `AdminSecurityPanel.tsx`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | App builds/runs without `VITE_TURNSTILE_SITE_KEY` | `TurnstileWidget` evaluates `SITE_KEY` as `''`, renders `null`, and `AdminSecurityPanel` flags it as pending |
| 2 | On Vercel Production, `api/_shared.ts` checks `TURNSTILE_SECRET_KEY` | Fails closed (`400`) if the secret is missing |
| 3 | User clicks "Solicitar nuevo código" from `enter_code` mode | Transitions to `forgot_password`, resetting `captchaToken` and rendering the `admin_password_reset` challenge |

#### Conclusion
**Fix Verified** - No third-party site key ships in source code, and password-reset retries always present a matching Turnstile action challenge.
