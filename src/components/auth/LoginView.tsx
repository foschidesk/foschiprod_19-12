import { useState, useEffect } from 'react'
import {
  Mail,
  KeyRound,
  Eye,
  EyeOff,
  ArrowLeft,
  AlertCircle,
  CheckCircle,
  LogIn,
  ArrowRight,
  Lock,
  Loader2,
  RefreshCw,
  HelpCircle,
  ShieldCheck,
} from 'lucide-react'
import { useAuth, ROUTES } from '../../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { useTheme } from '../../context/ThemeContext'
import ThemeToggle from '../admin/ThemeToggle'
import BrandLogo from '../BrandLogo'
import TurnstileWidget, { isTurnstileEnabled } from '../TurnstileWidget'
import { MIN_ADMIN_PASSWORD_LENGTH, validateStrongPassword } from '../../utils/passwordPolicy'

type AuthMode = 'login' | 'mfa_challenge' | 'forgot_password' | 'enter_code' | 'reset_success'

export default function LoginView() {
  const {
    login,
    verifyMfaLogin,
    cancelMfaLogin,
    pendingMfaChallenge,
    requestPasswordReset,
    confirmPasswordReset,
    setActiveView,
    isAuthenticated,
  } = useAuth()
  const navigate = useNavigate()
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  // View mode
  const [mode, setMode] = useState<AuthMode>('login')

  // Login form state
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)

  // Password reset form state
  const [resetEmail, setResetEmail] = useState('')
  const [resetCode, setResetCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // Status feedback
  const [mfaCode, setMfaCode] = useState('')
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [captchaResetSignal, setCaptchaResetSignal] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const passwordPolicy = validateStrongPassword(newPassword)

  // Redirect immediately if already authenticated.
  useEffect(() => {
    if (isAuthenticated) {
      setActiveView('dashboard')
      if (window.location.pathname !== ROUTES.dashboard) {
        navigate(ROUTES.dashboard, { replace: true })
      }
    }
  }, [isAuthenticated, setActiveView, navigate])

  // Switch automatically into 2FA prompt when a pending MFA challenge exists
  useEffect(() => {
    if (pendingMfaChallenge) {
      setMode('mfa_challenge')
      setError(null)
    }
  }, [pendingMfaChallenge])

  // Clear messages when switching modes
  const switchMode = (newMode: AuthMode) => {
    setMode(newMode)
    setError(null)
    setSuccessMsg(null)
    setCaptchaToken(null)
    setCaptchaResetSignal((prev) => prev + 1)
    if (newMode === 'forgot_password' && email && !resetEmail) {
      setResetEmail(email)
    }
  }

  // Handle Administrator Login
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    if (isTurnstileEnabled && !captchaToken) {
      setError('Por favor completá la verificación de seguridad (CAPTCHA) antes de ingresar.')
      return
    }

    setIsLoading(true)

    try {
      const res = await login(email, password, captchaToken)
      if (res.success && res.mfaRequired) {
        setMfaCode('')
        setMode('mfa_challenge')
        setSuccessMsg('Credenciales válidas. Ingresá el código 2FA de tu app autenticadora.')
      } else if (res.success) {
        setSuccessMsg('¡Identidad de administrador confirmada! Ingresando al panel...')
        setActiveView('dashboard')
        navigate(ROUTES.dashboard)
      } else {
        setError(res.error || 'Credenciales de administrador incorrectas.')
      }
    } catch {
      setError('Ocurrió un error inesperado al conectar con el servidor de autenticación.')
    } finally {
      setCaptchaToken(null)
      setCaptchaResetSignal((prev) => prev + 1)
      setIsLoading(false)
    }
  }

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)
    setIsLoading(true)

    try {
      const res = await verifyMfaLogin(mfaCode)
      if (res.success) {
        setSuccessMsg('¡Verificación 2FA completada! Ingresando al panel...')
      } else {
        setError(res.error || 'Código 2FA inválido o expirado.')
      }
    } catch {
      setError('Error al verificar el código 2FA.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCancelMfa = async () => {
    await cancelMfaLogin()
    setMfaCode('')
    setError(null)
    setSuccessMsg(null)
    setMode('login')
  }

  // Handle Request Password Reset
  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    if (isTurnstileEnabled && !captchaToken) {
      setError('Por favor completá la verificación de seguridad (CAPTCHA) antes de continuar.')
      return
    }

    setIsLoading(true)

    try {
      const res = await requestPasswordReset(resetEmail, captchaToken)
      if (res.success) {
        setSuccessMsg(
          res.message ||
            'Si el correo pertenece a un administrador autorizado, recibirás el código en tu bandeja de entrada.'
        )
        setResetCode('')
        setMode('enter_code')
      } else {
        setError(res.error || 'No fue posible solicitar el restablecimiento. Verifica el correo.')
      }
    } catch {
      setError('Error de conexión al solicitar el código de recuperación.')
    } finally {
      setCaptchaToken(null)
      setCaptchaResetSignal((prev) => prev + 1)
      setIsLoading(false)
    }
  }

  // Handle Confirm Password Reset
  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    if (isTurnstileEnabled && !captchaToken) {
      setError('Por favor completá la verificación de seguridad (CAPTCHA) antes de continuar.')
      return
    }

    if (!passwordPolicy.valid) {
      setError(passwordPolicy.error || `La nueva contraseña debe tener al menos ${MIN_ADMIN_PASSWORD_LENGTH} caracteres, mayúsculas, minúsculas, número y símbolo.`)
      return
    }

    if (newPassword !== confirmPassword) {
      setError('Las contraseñas ingresadas no coinciden. Por favor verifícalas.')
      return
    }

    setIsLoading(true)

    try {
      const res = await confirmPasswordReset({
        email: resetEmail,
        code: resetCode,
        newPassword,
        captchaToken,
      })

      if (res.success) {
        setSuccessMsg(res.message || '¡Contraseña restablecida con éxito!')
        setEmail(resetEmail)
        setPassword('')
        setNewPassword('')
        setConfirmPassword('')
        setResetCode('')
        setMode('reset_success')
      } else {
        setError(res.error || 'Código incorrecto o expirado. Por favor solicita uno nuevo.')
      }
    } catch {
      setError('Error al procesar el cambio de contraseña en el servidor.')
    } finally {
      setCaptchaToken(null)
      setCaptchaResetSignal((prev) => prev + 1)
      setIsLoading(false)
    }
  }

  return (
    <div className={`min-h-dvh flex flex-col justify-between items-center px-4 py-5 sm:py-8 relative overflow-x-clip transition-colors duration-300 ${
      isDark ? 'bg-gray-950 text-white' : 'bg-slate-50 text-slate-900'
    }`}>
      {/* Background Ambience */}
      <div className={`fixed top-1/4 left-1/4 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
        isDark ? 'bg-cyan-500/10' : 'bg-cyan-500/15'
      }`} />
      <div className={`fixed bottom-1/4 right-1/4 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
        isDark ? 'bg-blue-600/10' : 'bg-blue-600/10'
      }`} />
      <div className="fixed inset-0 bg-[linear-gradient(rgba(59,130,246,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(99,102,241,0.035)_1px,transparent_1px)] bg-[size:50px_50px] pointer-events-none" />

      {/* Top Navigation Bar: Back & Theme (in normal flow so it never overlaps on short screens) */}
      <div className="w-full max-w-5xl flex items-center justify-between gap-3 relative z-20 mb-6 sm:mb-4">
        <button
          onClick={() => setActiveView('public')}
          className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all backdrop-blur-md border whitespace-nowrap shrink-0 ${
            isDark
              ? 'bg-gray-900/80 hover:bg-gray-800 border-gray-800 text-gray-300 hover:text-white'
              : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 hover:text-slate-900 shadow-xs'
          }`}
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Volver al sitio</span>
        </button>

        <ThemeToggle compact />
      </div>

      <div className="w-full max-w-md relative z-10">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="flex justify-center mb-3">
            <BrandLogo size="lg" variant="icon" framed />
          </div>
          <h1 className={`text-2xl sm:text-3xl font-bold ${
            isDark
              ? 'bg-gradient-to-r from-white via-cyan-100 to-blue-200 bg-clip-text text-transparent'
              : 'bg-gradient-to-r from-slate-900 via-slate-800 to-cyan-900 bg-clip-text text-transparent'
          }`}>
            {mode === 'login' && 'Acceso Administrativo'}
            {mode === 'mfa_challenge' && 'Verificación en 2 Pasos'}
            {mode === 'forgot_password' && 'Recuperar Contraseña'}
            {mode === 'enter_code' && 'Restablecer Clave'}
            {mode === 'reset_success' && 'Clave Restablecida'}
          </h1>
          <p className={`text-xs sm:text-sm mt-1.5 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
            {mode === 'login' && 'Ingreso exclusivo para administradores de FoschiDesk_'}
            {mode === 'mfa_challenge' && 'Ingresá el código de 6 dígitos de tu app autenticadora'}
            {mode === 'forgot_password' && 'Verificación segura para cuentas de administrador'}
            {mode === 'enter_code' && 'Ingresa el código de 6 dígitos y tu nueva clave'}
            {mode === 'reset_success' && 'Tu contraseña ha sido actualizada con éxito'}
          </p>

          <div className="mt-3 inline-flex flex-wrap items-center justify-center text-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold border bg-amber-500/10 border-amber-500/25 text-amber-500 dark:text-amber-400 max-w-full">
            <Lock className="w-3 h-3 shrink-0" />
            <span>Acceso Restringido • Sin Registro Público</span>
          </div>
        </div>

        {/* Card Container */}
        <div className={`rounded-3xl p-6 sm:p-8 backdrop-blur-xl border transition-all ${
          isDark
            ? 'bg-gray-900/85 border-gray-800 shadow-2xl shadow-black/60'
            : 'bg-white border-slate-200 shadow-xl shadow-slate-200/50'
        }`}>
          {/* Error notification */}
          {error && (
            <div className={`mb-5 p-3.5 rounded-2xl flex items-start gap-2.5 text-xs border animate-fade-in ${
              isDark ? 'bg-red-950/50 border-red-800/50 text-red-300' : 'bg-red-50 border-red-200 text-red-800'
            }`}>
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{error}</span>
            </div>
          )}

          {/* Success notification */}
          {successMsg && (
            <div className={`mb-5 p-3.5 rounded-2xl flex items-start gap-2.5 text-xs border animate-fade-in ${
              isDark ? 'bg-emerald-950/50 border-emerald-800/50 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}>
              <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{successMsg}</span>
            </div>
          )}



          {/* ============================================ */}
          {/* 1. LOGIN FORM */}
          {/* ============================================ */}
          {mode === 'login' && (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  Correo Electrónico de Administrador
                </label>
                <div className="relative">
                  <div className={`absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none ${
                    isDark ? 'text-gray-500' : 'text-slate-400'
                  }`}>
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@foschidesk.io"
                    className={`w-full pl-10 pr-4 py-3 rounded-xl text-xs sm:text-sm border transition-all focus:outline-none focus:ring-2 ${
                      isDark
                        ? 'bg-gray-950/80 border-gray-700 text-white placeholder-gray-600 focus:border-cyan-500 focus:ring-cyan-500/20'
                        : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:ring-cyan-500/20 focus:bg-white'
                    }`}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className={`block text-xs font-semibold ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                    Contraseña
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot_password')}
                    className="text-[11px] text-cyan-600 dark:text-cyan-400 hover:text-cyan-500 font-medium hover:underline flex items-center gap-1 transition-colors"
                  >
                    <KeyRound className="w-3 h-3" />
                    <span>¿Olvidaste tu contraseña?</span>
                  </button>
                </div>
                <div className="relative">
                  <div className={`absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none ${
                    isDark ? 'text-gray-500' : 'text-slate-400'
                  }`}>
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className={`w-full pl-10 pr-10 py-3 rounded-xl text-xs sm:text-sm border transition-all focus:outline-none focus:ring-2 ${
                      isDark
                        ? 'bg-gray-950/80 border-gray-700 text-white placeholder-gray-600 focus:border-cyan-500 focus:ring-cyan-500/20'
                        : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:ring-cyan-500/20 focus:bg-white'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className={`absolute inset-y-0 right-0 pr-3.5 flex items-center transition-colors ${
                      isDark ? 'text-gray-500 hover:text-gray-300' : 'text-slate-400 hover:text-slate-700'
                    }`}
                    title={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className={`flex items-center justify-between text-xs pt-1 ${
                isDark ? 'text-gray-400' : 'text-slate-500'
              }`}>
                <label className={`flex items-center gap-2 cursor-pointer ${
                  isDark ? 'hover:text-gray-300' : 'hover:text-slate-800'
                }`}>
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded text-cyan-500 focus:ring-cyan-500 cursor-pointer"
                  />
                  <span>Recordar sesión</span>
                </label>
                <span className="text-[11px] font-mono text-cyan-600 dark:text-cyan-400">
                  PostgreSQL RLS
                </span>
              </div>

              {isTurnstileEnabled && (
                <div className="pt-1 flex justify-center">
                  <TurnstileWidget
                    action="admin_login"
                    onTokenChange={setCaptchaToken}
                    resetSignal={captchaResetSignal}
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full mt-2 py-3.5 px-4 bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:via-blue-500 hover:to-indigo-500 text-white font-semibold rounded-xl shadow-lg shadow-cyan-500/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50 group text-sm hover:scale-[1.01] active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-cyan-400"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Verificando permisos de administrador...</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap">Ingresar al Panel</span>
                    <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* ============================================ */}
          {/* 1B. MFA / 2FA TOTP CHALLENGE                 */}
          {/* ============================================ */}
          {mode === 'mfa_challenge' && (
            <form onSubmit={handleVerifyMfa} className="space-y-4">
              <div className={`p-3.5 rounded-2xl text-xs leading-relaxed border ${
                isDark ? 'bg-cyan-950/30 border-cyan-800/40 text-cyan-200' : 'bg-cyan-50 border-cyan-200 text-cyan-900'
              }`}>
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
                  <span>
                    Esta cuenta tiene autenticación de dos factores (2FA) habilitada
                    {pendingMfaChallenge?.email ? ` para ${pendingMfaChallenge.email}` : ''}. Ingresá el código temporal de 6 dígitos.
                  </span>
                </div>
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  Código 2FA (6 dígitos)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  required
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className={`w-full px-4 py-3 rounded-xl text-center font-mono font-bold text-lg tracking-[0.35em] border transition-all focus:outline-none focus:ring-2 ${
                    isDark
                      ? 'bg-gray-950/80 border-gray-700 text-cyan-400 placeholder-gray-600 focus:border-cyan-500 focus:ring-cyan-500/20'
                      : 'bg-slate-50 border-slate-300 text-cyan-700 placeholder-slate-400 focus:border-cyan-500 focus:ring-cyan-500/20 focus:bg-white'
                  }`}
                />
              </div>

              <button
                type="submit"
                disabled={isLoading || mfaCode.length !== 6}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:via-blue-500 hover:to-indigo-500 text-white font-semibold rounded-xl shadow-lg shadow-cyan-500/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50 text-sm"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Verificando código 2FA...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Confirmar e Ingresar</span>
                  </>
                )}
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={handleCancelMfa}
                  className={`text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                    isDark ? 'text-gray-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Cancelar y volver al inicio de sesión</span>
                </button>
              </div>
            </form>
          )}

          {/* ============================================ */}
          {/* 2. FORGOT PASSWORD - STEP 1 (REQUEST CODE)   */}
          {/* ============================================ */}
          {mode === 'forgot_password' && (
            <form onSubmit={handleRequestReset} className="space-y-4">
              <div className={`p-3.5 rounded-2xl text-xs leading-relaxed border ${
                isDark ? 'bg-cyan-950/30 border-cyan-800/40 text-cyan-200' : 'bg-cyan-50 border-cyan-200 text-cyan-900'
              }`}>
                <div className="flex items-start gap-2">
                  <HelpCircle className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
                  <span>
                    Ingresa el correo electrónico de tu cuenta de administrador. Validaremos tus privilegios y generaremos un código de verificación seguro para actualizar tu contraseña.
                  </span>
                </div>
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  Correo Electrónico de Administrador
                </label>
                <div className="relative">
                  <div className={`absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none ${
                    isDark ? 'text-gray-500' : 'text-slate-400'
                  }`}>
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    required
                    autoFocus
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="admin@foschidesk.io"
                    className={`w-full pl-10 pr-4 py-3 rounded-xl text-xs sm:text-sm border transition-all focus:outline-none focus:ring-2 ${
                      isDark
                        ? 'bg-gray-950/80 border-gray-700 text-white placeholder-gray-600 focus:border-cyan-500 focus:ring-cyan-500/20'
                        : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:ring-cyan-500/20 focus:bg-white'
                    }`}
                  />
                </div>
              </div>

              {isTurnstileEnabled && (
                <div className="pt-1 flex justify-center">
                  <TurnstileWidget
                    action="admin_password_reset"
                    onTokenChange={setCaptchaToken}
                    resetSignal={captchaResetSignal}
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full mt-2 py-3.5 px-4 bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:via-blue-500 hover:to-indigo-500 text-white font-semibold rounded-xl shadow-lg shadow-cyan-500/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50 text-sm hover:scale-[1.01] active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-cyan-400"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Generando código de seguridad...</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="w-4 h-4" />
                    <span>Enviar Código de Recuperación</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`text-xs font-medium flex items-center justify-center gap-1.5 mx-auto transition-colors ${
                    isDark ? 'text-gray-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Volver al inicio de sesión</span>
                </button>
              </div>
            </form>
          )}

          {/* ============================================ */}
          {/* 3. ENTER CODE & SET NEW PASSWORD (STEP 2)   */}
          {/* ============================================ */}
          {mode === 'enter_code' && (
            <form onSubmit={handleConfirmReset} className="space-y-4">
              <div className={`p-3 rounded-2xl border text-xs leading-relaxed ${
                isDark ? 'bg-cyan-950/30 border-cyan-800/40 text-cyan-200' : 'bg-cyan-50 border-cyan-200 text-cyan-900'
              }`}>
                Revisa tu bandeja de entrada o carpeta de spam en <span className="font-mono font-semibold">{resetEmail}</span> e ingresa el código de verificación recibido.
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  Código de Verificación (6 Dígitos)
                </label>
                <div className="relative">
                  <div className={`absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none ${
                    isDark ? 'text-gray-500' : 'text-slate-400'
                  }`}>
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value.trim())}
                    placeholder="Ej. 920825"
                    className={`w-full pl-10 pr-4 py-3 rounded-xl text-center font-mono font-bold text-base tracking-widest border transition-all focus:outline-none focus:ring-2 ${
                      isDark
                        ? 'bg-gray-950/80 border-gray-700 text-cyan-400 placeholder-gray-600 focus:border-cyan-500 focus:ring-cyan-500/20'
                        : 'bg-slate-50 border-slate-300 text-cyan-700 placeholder-slate-400 focus:border-cyan-500 focus:ring-cyan-500/20 focus:bg-white'
                    }`}
                  />
                </div>
                <p className={`text-[11px] mt-1 text-right ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
                  Expira en 15 minutos
                </p>
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  Nueva Contraseña
                </label>
                <div className="relative">
                  <div className={`absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none ${
                    isDark ? 'text-gray-500' : 'text-slate-400'
                  }`}>
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={MIN_ADMIN_PASSWORD_LENGTH}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={`Mínimo ${MIN_ADMIN_PASSWORD_LENGTH} caracteres seguros`}
                    className={`w-full pl-10 pr-10 py-3 rounded-xl text-xs sm:text-sm border transition-all focus:outline-none focus:ring-2 ${
                      isDark
                        ? 'bg-gray-950/80 border-gray-700 text-white placeholder-gray-600 focus:border-cyan-500 focus:ring-cyan-500/20'
                        : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:ring-cyan-500/20 focus:bg-white'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className={`absolute inset-y-0 right-0 pr-3.5 flex items-center transition-colors ${
                      isDark ? 'text-gray-500 hover:text-gray-300' : 'text-slate-400 hover:text-slate-700'
                    }`}
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <div className={`mt-2 grid grid-cols-2 gap-1.5 text-[11px] ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                  <span className={passwordPolicy.checks.minLength ? 'text-emerald-500 font-medium' : ''}>
                    • Mínimo {MIN_ADMIN_PASSWORD_LENGTH} caracteres
                  </span>
                  <span className={passwordPolicy.checks.uppercase && passwordPolicy.checks.lowercase ? 'text-emerald-500 font-medium' : ''}>
                    • Mayúscula y minúscula
                  </span>
                  <span className={passwordPolicy.checks.number ? 'text-emerald-500 font-medium' : ''}>
                    • Al menos 1 número
                  </span>
                  <span className={passwordPolicy.checks.symbol ? 'text-emerald-500 font-medium' : ''}>
                    • Al menos 1 símbolo (!@#$)
                  </span>
                </div>
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  Confirmar Nueva Contraseña
                </label>
                <div className="relative">
                  <div className={`absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none ${
                    isDark ? 'text-gray-500' : 'text-slate-400'
                  }`}>
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={MIN_ADMIN_PASSWORD_LENGTH}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repite la contraseña"
                    className={`w-full pl-10 pr-10 py-3 rounded-xl text-xs sm:text-sm border transition-all focus:outline-none focus:ring-2 ${
                      isDark
                        ? 'bg-gray-950/80 border-gray-700 text-white placeholder-gray-600 focus:border-cyan-500 focus:ring-cyan-500/20'
                        : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:ring-cyan-500/20 focus:bg-white'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className={`absolute inset-y-0 right-0 pr-3.5 flex items-center transition-colors ${
                      isDark ? 'text-gray-500 hover:text-gray-300' : 'text-slate-400 hover:text-slate-700'
                    }`}
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {confirmPassword && newPassword !== confirmPassword && (
                  <p className="text-[11px] text-red-500 mt-1">Las contraseñas no coinciden.</p>
                )}
                {confirmPassword && newPassword === confirmPassword && (
                  <p className="text-[11px] text-emerald-500 mt-1 flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" />
                    <span>Las contraseñas coinciden.</span>
                  </p>
                )}
              </div>

              {isTurnstileEnabled && (
                <div className="pt-1 flex justify-center">
                  <TurnstileWidget
                    action="admin_password_confirm"
                    onTokenChange={setCaptchaToken}
                    resetSignal={captchaResetSignal}
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={
                  isLoading ||
                  !passwordPolicy.valid ||
                  (confirmPassword.length > 0 && newPassword !== confirmPassword)
                }
                className="w-full mt-2 py-3.5 px-4 bg-gradient-to-r from-emerald-500 via-teal-600 to-cyan-600 hover:from-emerald-400 hover:via-teal-500 hover:to-cyan-500 text-white font-semibold rounded-xl shadow-lg shadow-emerald-500/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50 text-sm hover:scale-[1.01] active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-emerald-400"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Actualizando contraseña en base de datos...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    <span>Restablecer y Actualizar Contraseña</span>
                  </>
                )}
              </button>

              <div className="pt-2 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => switchMode('forgot_password')}
                  disabled={isLoading}
                  className={`font-medium flex items-center gap-1 transition-colors ${
                    isDark ? 'text-cyan-400 hover:text-cyan-300' : 'text-cyan-600 hover:text-cyan-800'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Solicitar nuevo código</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`font-medium flex items-center gap-1 transition-colors ${
                    isDark ? 'text-gray-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Volver al login</span>
                </button>
              </div>
            </form>
          )}

          {/* ============================================ */}
          {/* 4. SUCCESS SCREEN                           */}
          {/* ============================================ */}
          {mode === 'reset_success' && (
            <div className="text-center py-4 space-y-4">
              <div className="w-16 h-16 mx-auto rounded-3xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-500 ring-4 ring-emerald-500/10">
                <CheckCircle className="w-8 h-8" />
              </div>
              <div>
                <h3 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  ¡Contraseña Actualizada!
                </h3>
                <p className={`text-xs mt-1.5 leading-relaxed ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                  Tu nueva contraseña ha sido configurada y almacenada de forma segura en PostgreSQL con encriptación bcrypt. Ya puedes acceder con tu clave actualizada.
                </p>
              </div>

              <div className={`p-3 rounded-2xl text-xs border text-left flex items-center gap-2.5 ${
                isDark ? 'bg-gray-950/60 border-gray-800 text-gray-300' : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}>
                <Mail className="w-4 h-4 text-cyan-500 shrink-0" />
                <div className="truncate">
                  <span className="text-[11px] text-gray-400 block">Usuario Administrador:</span>
                  <span className="font-medium font-mono text-xs">{email}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => switchMode('login')}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:via-blue-500 hover:to-indigo-500 text-white font-semibold rounded-xl shadow-lg shadow-cyan-500/25 transition-all flex items-center justify-center gap-2 text-sm hover:scale-[1.01] active:scale-[0.99]"
              >
                <LogIn className="w-4 h-4" />
                <span>Iniciar Sesión Ahora</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Security policy note */}
          <div className={`mt-6 pt-5 border-t text-[11px] leading-relaxed ${
            isDark ? 'border-gray-800/80 text-gray-500' : 'border-slate-100 text-slate-500'
          }`}>
            <p className="text-center">
              Las cuentas de acceso son administradas exclusivamente en PostgreSQL con autenticación RLS. No se permite el registro público ni cuentas preconfiguradas sin credenciales reales.
            </p>
          </div>
        </div>

        {/* Footer info */}
        <p className={`text-center text-xs mt-6 flex flex-wrap items-center justify-center gap-1.5 ${
          isDark ? 'text-gray-600' : 'text-slate-400'
        }`}>
          <Lock className="w-3 h-3 text-cyan-500/60 shrink-0" />
          <span>FoschiDesk_ Enterprise • Autenticación segura con PostgreSQL RLS</span>
        </p>
      </div>
      <div className="h-4 shrink-0" aria-hidden="true" />
    </div>
  )
}
