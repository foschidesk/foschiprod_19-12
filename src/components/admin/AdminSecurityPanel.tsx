import { useEffect, useState } from 'react'
import {
  ShieldCheck,
  Shield,
  ShieldAlert,
  KeyRound,
  Copy,
  Check,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Database,
  RefreshCw,
  Link2,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import { useToast } from '../../context/ToastContext'
import projectService from '../../services/projectService'
import supabase from '../../services/supabase'
import db from '../../services/supabaseClient'
import { isTurnstileEnabled } from '../TurnstileWidget'
import { computePortalTokenStats, type PortalTokenStats } from '../../utils/portalTokenStats'

interface TotpFactorSummary {
  id: string
  friendlyName?: string
  status: string
}

interface EnrollmentData {
  factorId: string
  qrCodeUrl: string
  secret: string
}

function isSafeQrDataUrl(url: string): boolean {
  return typeof url === 'string' && (url.startsWith('data:image/svg+xml') || url.startsWith('data:image/png'))
}

export default function AdminSecurityPanel() {
  const { theme } = useTheme()
  const toast = useToast()
  const { refreshMfaStatus } = useAuth()
  const isDark = theme === 'dark'

  // MFA state
  const [factors, setFactors] = useState<TotpFactorSummary[]>([])
  const [loadingMfa, setLoadingMfa] = useState(true)
  const [enrollment, setEnrollment] = useState<EnrollmentData | null>(null)
  const [verifyCode, setVerifyCode] = useState('')
  const [mfaBusy, setMfaBusy] = useState(false)
  const [mfaError, setMfaError] = useState<string | null>(null)
  const [mfaSuccess, setMfaSuccess] = useState<string | null>(null)
  const [copiedSecret, setCopiedSecret] = useState(false)
  const [unenrollTargetId, setUnenrollTargetId] = useState<string | null>(null)
  const [unenrollCode, setUnenrollCode] = useState('')

  // Log retention state
  const [retentionDays, setRetentionDays] = useState<number>(90)
  const [cleanupBusy, setCleanupBusy] = useState(false)
  const [cleanupResult, setCleanupResult] = useState<string | null>(null)
  const [cleanupError, setCleanupError] = useState<string | null>(null)

  // Portal token hygiene summary
  const [tokenStats, setTokenStats] = useState<{ loading: boolean } & PortalTokenStats>({
    loading: true,
    active: 0,
    expiringSoon: 0,
    expired: 0,
    legacyNoExpiry: 0,
    missing: 0,
  })

  const loadMfaFactors = async () => {
    setLoadingMfa(true)
    try {
      const { data, error } = await supabase.auth.mfa.listFactors()
      if (!error && data?.totp) {
        setFactors(
          data.totp.map((f: any) => ({
            id: String(f.id),
            friendlyName: f.friendly_name || 'App Autenticadora',
            status: String(f.status || 'unverified'),
          }))
        )
      }
    } catch {
      // Ignore if auth session isn't ready
    } finally {
      setLoadingMfa(false)
    }
  }

  useEffect(() => {
    loadMfaFactors()
    let active = true
    projectService
      .getProjects()
      .then((projects) => {
        if (!active) return
        setTokenStats({ loading: false, ...computePortalTokenStats(projects) })
      })
      .catch(() => {
        if (active) setTokenStats((prev) => ({ ...prev, loading: false }))
      })
    return () => {
      active = false
    }
  }, [])

  const verifiedFactors = factors.filter((f) => f.status === 'verified')

  const handleStartEnroll = async () => {
    setMfaBusy(true)
    setMfaError(null)
    setMfaSuccess(null)
    try {
      // Remove stale unverified factors first to keep enrollment clean
      const stale = factors.filter((f) => f.status !== 'verified')
      for (const s of stale) {
        await supabase.auth.mfa.unenroll({ factorId: s.id }).catch(() => {})
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'FoschiDesk_ Admin',
      })

      if (error || !data?.id || !data?.totp?.qr_code) {
        setMfaError(error?.message || 'No se pudo iniciar la configuración de 2FA.')
        return
      }

      const qrUrl = String(data.totp.qr_code)
      if (!isSafeQrDataUrl(qrUrl)) {
        setMfaError('Formato de código QR no reconocido.')
        return
      }

      setEnrollment({
        factorId: data.id,
        qrCodeUrl: qrUrl,
        secret: String(data.totp.secret || ''),
      })
      setVerifyCode('')
    } catch (err: any) {
      setMfaError(err?.message || 'Error al configurar autenticación en 2 pasos.')
    } finally {
      setMfaBusy(false)
    }
  }

  const handleConfirmEnroll = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!enrollment) return
    const cleanCode = verifyCode.replace(/\s+/g, '')
    if (!/^\d{6}$/.test(cleanCode)) {
      setMfaError('Ingresá el código de 6 dígitos generado por tu app.')
      return
    }

    setMfaBusy(true)
    setMfaError(null)
    setMfaSuccess(null)
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: enrollment.factorId,
        code: cleanCode,
      })

      if (error) {
        setMfaError('Código incorrecto. Verificá la hora de tu dispositivo e intentá de nuevo.')
        return
      }

      setEnrollment(null)
      setVerifyCode('')
      const okMsg = 'Autenticación 2FA (TOTP) activada correctamente para tu cuenta.'
      setMfaSuccess(okMsg)
      toast.success(okMsg)
      await Promise.all([loadMfaFactors(), refreshMfaStatus()])
    } catch (err: any) {
      setMfaError(err?.message || 'No se pudo verificar el código 2FA.')
    } finally {
      setMfaBusy(false)
    }
  }

  const handleDisableFactor = async (e: React.FormEvent, factorId: string) => {
    e.preventDefault()
    const cleanCode = unenrollCode.replace(/\s+/g, '')
    if (!/^\d{6}$/.test(cleanCode)) {
      setMfaError('Ingresá tu código TOTP actual de 6 dígitos para confirmar la desactivación de 2FA.')
      return
    }

    setMfaBusy(true)
    setMfaError(null)
    setMfaSuccess(null)
    try {
      const { error: verifyErr } = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code: cleanCode,
      })
      if (verifyErr) {
        setMfaError('Código 2FA inválido o expirado. No se desactivó el factor.')
        return
      }

      const { error } = await supabase.auth.mfa.unenroll({ factorId })
      if (error) {
        setMfaError(error.message || 'No se pudo desactivar el factor 2FA.')
        return
      }
      setUnenrollTargetId(null)
      setUnenrollCode('')
      const okMsg = 'Factor 2FA desvinculado de tu cuenta.'
      setMfaSuccess(okMsg)
      toast.warning(okMsg)
      await Promise.all([loadMfaFactors(), refreshMfaStatus()])
    } catch (err: any) {
      setMfaError(err?.message || 'Error al desactivar 2FA.')
    } finally {
      setMfaBusy(false)
    }
  }

  const handleCopySecret = async (secret: string) => {
    try {
      await navigator.clipboard.writeText(secret)
      setCopiedSecret(true)
      setTimeout(() => setCopiedSecret(false), 2000)
    } catch {
      // Ignore clipboard failures
    }
  }

  const handleRunCleanup = async () => {
    setCleanupBusy(true)
    setCleanupError(null)
    setCleanupResult(null)
    try {
      const { data, error } = await db.rpc('cleanup_old_security_logs', {
        p_retention_days: retentionDays,
      })

      if (error) {
        setCleanupError(
          error.message.includes('Could not find the function') || error.message.includes('42883')
            ? 'La función cleanup_old_security_logs aún no está instalada. Ejecutá la migración 016 en Supabase.'
            : error.message
        )
        return
      }

      const deleted = (data as any)?.deleted || {}
      const total =
        (Number(deleted.ai_api_logs) || 0) +
        (Number(deleted.site_analytics) || 0) +
        (Number(deleted.password_resets) || 0) +
        (Number(deleted.admin_audit_logs) || 0)

      const summaryMsg = `Limpieza completada (${retentionDays} días): ${total} registros antiguos depurados (IA: ${deleted.ai_api_logs || 0}, Analítica: ${deleted.site_analytics || 0}, Resets: ${deleted.password_resets || 0}, Auditoría >180d: ${deleted.admin_audit_logs || 0}).`
      setCleanupResult(summaryMsg)
      toast.success(`Limpieza completada: ${total} registros depurados.`)
    } catch (err: any) {
      const msg = err?.message || 'No se pudo ejecutar la limpieza de logs.'
      setCleanupError(msg)
      toast.error(msg)
    } finally {
      setCleanupBusy(false)
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* 2FA TOTP Card */}
      <div
        className={`p-6 rounded-3xl border transition-all ${
          isDark ? 'bg-gray-900/70 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
        }`}
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                verifiedFactors.length > 0
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : 'bg-cyan-500/15 text-cyan-500'
              }`}
            >
              {verifiedFactors.length > 0 ? <ShieldCheck className="w-5 h-5" /> : <Shield className="w-5 h-5" />}
            </div>
            <div>
              <h3 className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Seguridad 2FA (TOTP)
              </h3>
              <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                Protegé tu cuenta admin con Google Authenticator, Authy o 1Password.
              </p>
            </div>
          </div>

          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
              verifiedFactors.length > 0
                ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/25'
                : 'bg-amber-500/10 text-amber-500 border-amber-500/25'
            }`}
          >
            {loadingMfa ? 'Cargando...' : verifiedFactors.length > 0 ? '2FA Activo' : 'Sin 2FA'}
          </span>
        </div>

        {mfaError && (
          <div className="mb-4 p-3 rounded-xl border border-red-500/25 bg-red-500/10 text-red-400 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{mfaError}</span>
          </div>
        )}

        {mfaSuccess && (
          <div className="mb-4 p-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-500 text-xs flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{mfaSuccess}</span>
          </div>
        )}

        {enrollment ? (
          <form onSubmit={handleConfirmEnroll} className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-2xl border border-gray-700/40 bg-slate-50 dark:bg-gray-950/60">
              <img
                src={enrollment.qrCodeUrl}
                alt="Código QR para app autenticadora 2FA"
                className="w-32 h-32 rounded-xl bg-white p-1.5 border border-slate-200 shrink-0"
              />
              <div className="space-y-2 text-xs min-w-0 flex-1">
                <p className={`font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  1. Escaneá el QR con tu app autenticadora
                </p>
                <p className={isDark ? 'text-gray-400' : 'text-slate-600'}>
                  O ingresá la clave manual:
                </p>
                <div className="flex items-center gap-2">
                  <code className="px-2 py-1 rounded bg-gray-900 text-cyan-400 font-mono text-[11px] truncate">
                    {enrollment.secret}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopySecret(enrollment.secret)}
                    className="p-1.5 rounded-lg border border-gray-700 text-gray-400 hover:text-cyan-400"
                    title="Copiar clave secreta"
                  >
                    {copiedSecret ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Código de 6 dígitos"
                className={`flex-1 px-3.5 py-2.5 rounded-xl border text-xs font-mono tracking-widest outline-none ${
                  isDark
                    ? 'bg-gray-950 border-gray-700 text-white focus:border-cyan-500'
                    : 'bg-white border-slate-300 text-slate-900 focus:border-cyan-500'
                }`}
              />
              <button
                type="submit"
                disabled={mfaBusy || verifyCode.length !== 6}
                className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold disabled:opacity-50"
              >
                {mfaBusy ? 'Validando...' : 'Confirmar 2FA'}
              </button>
              <button
                type="button"
                onClick={() => setEnrollment(null)}
                className={`px-3 py-2.5 rounded-xl text-xs font-medium border ${
                  isDark ? 'border-gray-700 text-gray-400' : 'border-slate-300 text-slate-600'
                }`}
              >
                Cancelar
              </button>
            </div>
          </form>
        ) : verifiedFactors.length > 0 ? (
          <div className="space-y-3">
            {verifiedFactors.map((factor) => (
              <div
                key={factor.id}
                className={`p-3.5 rounded-2xl border space-y-3 text-xs ${
                  isDark ? 'bg-gray-950/60 border-gray-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <KeyRound className="w-4 h-4 text-emerald-500" />
                    <div>
                      <p className={`font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        {factor.friendlyName}
                      </p>
                      <p className="text-[11px] text-emerald-500">Verificado (requerido al iniciar sesión)</p>
                    </div>
                  </div>
                  {unenrollTargetId !== factor.id && (
                    <button
                      type="button"
                      disabled={mfaBusy}
                      onClick={() => {
                        setMfaError(null)
                        setUnenrollTargetId(factor.id)
                        setUnenrollCode('')
                      }}
                      className="px-3 py-1.5 rounded-lg border border-red-500/30 text-red-500 hover:bg-red-500/10 text-[11px] font-semibold"
                    >
                      Desactivar
                    </button>
                  )}
                </div>

                {unenrollTargetId === factor.id && (
                  <form
                    onSubmit={(e) => handleDisableFactor(e, factor.id)}
                    className="pt-2 border-t border-red-500/20 flex flex-col sm:flex-row sm:items-center gap-2"
                  >
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={unenrollCode}
                      onChange={(e) => setUnenrollCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Código TOTP actual (6 dígitos)"
                      className={`flex-1 px-3 py-2 rounded-xl border text-xs font-mono tracking-widest outline-none ${
                        isDark
                          ? 'bg-gray-900 border-gray-700 text-white focus:border-red-500'
                          : 'bg-white border-slate-300 text-slate-900 focus:border-red-500'
                      }`}
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={mfaBusy || unenrollCode.length !== 6}
                        className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[11px] font-semibold disabled:opacity-50"
                      >
                        {mfaBusy ? 'Validando...' : 'Confirmar Baja'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setUnenrollTargetId(null)
                          setUnenrollCode('')
                        }}
                        className={`px-3 py-2 rounded-xl text-[11px] font-medium border ${
                          isDark ? 'border-gray-700 text-gray-400' : 'border-slate-300 text-slate-600'
                        }`}
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
            <div className="flex items-start gap-2 text-xs text-amber-500">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Recomendado: activá 2FA para exigir un código TOTP además de tu contraseña.</span>
            </div>
            <button
              type="button"
              disabled={mfaBusy || loadingMfa}
              onClick={handleStartEnroll}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {mfaBusy ? 'Preparando QR...' : 'Activar 2FA (TOTP)'}
            </button>
          </div>
        )}
      </div>

      {/* Log Retention & Cleanup Card */}
      <div
        className={`p-6 rounded-3xl border transition-all ${
          isDark ? 'bg-gray-900/70 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
        }`}
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Retención de Logs & Privacidad
              </h3>
              <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                Depurá registros antiguos de analítica, resets expirados y logs de IA en PostgreSQL.
              </p>
            </div>
          </div>
        </div>

        {cleanupError && (
          <div className="mb-4 p-3 rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-500 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{cleanupError}</span>
          </div>
        )}

        {cleanupResult && (
          <div className="mb-4 p-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-500 text-xs flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{cleanupResult}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="retention-days" className={isDark ? 'text-gray-300' : 'text-slate-700'}>
              Conservar últimos:
            </label>
            <select
              id="retention-days"
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value))}
              className={`px-3 py-2 rounded-xl border text-xs outline-none ${
                isDark ? 'bg-gray-950 border-gray-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
              }`}
            >
              <option value={30}>30 días</option>
              <option value={90}>90 días (Recomendado)</option>
              <option value={180}>180 días</option>
            </select>
          </div>

          <button
            type="button"
            disabled={cleanupBusy}
            onClick={handleRunCleanup}
            className={`px-4 py-2.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
              isDark
                ? 'bg-gray-800 hover:bg-gray-700 border-gray-700 text-white'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-900 text-white'
            } disabled:opacity-50`}
          >
            {cleanupBusy ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Depurando...</span>
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Ejecutar Limpieza Ahora</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Portal Token Hygiene Summary Card */}
      <div
        className={`lg:col-span-2 p-6 rounded-3xl border transition-all ${
          isDark ? 'bg-gray-900/70 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 text-cyan-500 flex items-center justify-center">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Portales de Cliente & Vigencia de Tokens
              </h3>
              <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                Estado consolidado de los enlaces de acceso compartido (rotables desde Proyectos).
              </p>
            </div>
          </div>
        </div>

        {tokenStats.loading ? (
          <div className="flex items-center gap-2 text-xs text-gray-400 py-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-500" />
            <span>Verificando vigencia de tokens de portal...</span>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
              <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-gray-950/60 border-gray-800' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-[11px] text-gray-400 block mb-1">Vigentes</span>
                <span className="text-xl font-bold font-mono text-emerald-500">{tokenStats.active}</span>
              </div>
              <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-gray-950/60 border-gray-800' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-[11px] text-gray-400 block mb-1">Vencen &lt; 14 días</span>
                <span className={`text-xl font-bold font-mono ${tokenStats.expiringSoon > 0 ? 'text-amber-500' : isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  {tokenStats.expiringSoon}
                </span>
              </div>
              <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-gray-950/60 border-gray-800' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-[11px] text-gray-400 block mb-1">Expirados</span>
                <span className={`text-xl font-bold font-mono ${tokenStats.expired > 0 ? 'text-red-500' : isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  {tokenStats.expired}
                </span>
              </div>
              <div className={`p-3.5 rounded-2xl border ${tokenStats.legacyNoExpiry > 0 ? (isDark ? 'bg-amber-500/5 border-amber-500/30' : 'bg-amber-50 border-amber-200') : (isDark ? 'bg-gray-950/60 border-gray-800' : 'bg-slate-50 border-slate-200')}`}>
                <span className="text-[11px] text-gray-400 block mb-1">Sin vencimiento (legado)</span>
                <span className={`text-xl font-bold font-mono ${tokenStats.legacyNoExpiry > 0 ? 'text-amber-500' : isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  {tokenStats.legacyNoExpiry}
                </span>
              </div>
              <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-gray-950/60 border-gray-800' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-[11px] text-gray-400 block mb-1">Sin token</span>
                <span className={`text-xl font-bold font-mono ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  {tokenStats.missing}
                </span>
              </div>
            </div>
            {tokenStats.legacyNoExpiry > 0 && (
              <p className="text-[11px] text-amber-500">
                Hay {tokenStats.legacyNoExpiry} portal{tokenStats.legacyNoExpiry === 1 ? '' : 'es'} legado sin fecha de expiración. Rotá su token desde Proyectos para fijar vigencia de 90 días.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Cloudflare Turnstile Status Card */}
      <div
        className={`lg:col-span-2 p-6 rounded-3xl border transition-all ${
          isDark ? 'bg-gray-900/70 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                isTurnstileEnabled
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : 'bg-amber-500/15 text-amber-500'
              }`}
            >
              {isTurnstileEnabled ? <ShieldCheck className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
            </div>
            <div>
              <h3 className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Protección Anti-Bot (Cloudflare Turnstile)
              </h3>
              <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                {isTurnstileEnabled
                  ? 'Widget activo en acceso admin, recuperación de clave, contacto, newsletter y demo IA. Verificá que la clave secreta del servidor coincida en Vercel.'
                  : 'Sin clave pública de Turnstile configurada en este entorno. Configurá la clave pública y la clave secreta del servidor antes de desplegar en producción.'}
              </p>
            </div>
          </div>

          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap self-start sm:self-center ${
              isTurnstileEnabled
                ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/25'
                : 'bg-amber-500/10 text-amber-500 border-amber-500/25'
            }`}
          >
            {isTurnstileEnabled ? 'Activo en Frontend' : 'Pendiente de Clave'}
          </span>
        </div>
      </div>
    </div>
  )
}
