import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { PasswordResetResponse, PasswordResetConfirmResponse } from '../services/authService'

export interface AuthUser {
  id?: string
  username: string
  name: string
  email: string
  role: string
  loginAt: string
  isProjectAdmin?: boolean
}

export interface MfaChallengeState {
  factorId: string
  email: string
}

export type AdminTab = 'overview' | 'projects' | 'users' | 'leads' | 'newsletter' | 'generator' | 'history' | 'blog' | 'appearance' | 'database' | 'apiconfig'

interface AuthContextType {
  isAuthenticated: boolean
  user: AuthUser | null
  activeView: 'public' | 'dashboard' | 'login' | 'blog' | 'contact'
  activeAdminTab: AdminTab
  setActiveView: (view: 'public' | 'dashboard' | 'login' | 'blog' | 'contact') => void
  setActiveAdminTab: (tab: AdminTab) => void
  login: (email: string, password: string, captchaToken?: string | null) => Promise<{ success: boolean; mfaRequired?: boolean; error?: string }>
  verifyMfaLogin: (code: string) => Promise<{ success: boolean; error?: string }>
  cancelMfaLogin: () => Promise<void>
  pendingMfaChallenge: MfaChallengeState | null
  hasMfaEnabled: boolean
  refreshMfaStatus: () => Promise<void>
  signUp: (email: string, password: string, name?: string) => Promise<{ success: boolean; requireVerification?: boolean; error?: string }>
  verifyEmail: (email: string, code: string) => Promise<{ success: boolean; mfaRequired?: boolean; error?: string }>
  requestPasswordReset: (email: string, captchaToken?: string | null) => Promise<PasswordResetResponse>
  confirmPasswordReset: (params: { email: string; code: string; newPassword: string; captchaToken?: string | null }) => Promise<PasswordResetConfirmResponse>
  logout: () => Promise<void>
  openAdmin: (tab?: AdminTab) => void
  isLoadingAuth: boolean
}

const AUTH_STORAGE_KEY = 'foschidesk_admin_auth'
const LEGACY_AUTH_STORAGE_KEY = 'techbridge_admin_auth'

export const ROUTES = {
  public: '/',
  dashboard: '/dashboard',
  login: '/login',
  blog: '/blog',
  contact: '/contacto',
} as const

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES]

export const ADMIN_TAB_ROUTES: Record<string, AdminTab> = {
  '/proyectos': 'projects',
  '/projects': 'projects',
  '/usuarios': 'users',
  '/users': 'users',
  '/leads': 'leads',
  '/clientes': 'leads',
  '/generador': 'generator',
  '/ai-agent': 'generator',
  '/historial': 'history',
  '/historial-ia': 'history',
  '/newsletter': 'newsletter',
  '/suscriptores': 'newsletter',
  '/apariencia': 'appearance',
  '/estilos': 'appearance',
  '/database': 'database',
}

export const toRoute = (target: string): AppRoute | `/${string}` => {
  const clean = (target || '').replace(/^#/, '').toLowerCase()
  if (!clean || clean === 'inicio') return ROUTES.public
  if (clean === 'admin' || clean === 'dashboard') return ROUTES.dashboard
  if (clean === 'login') return ROUTES.login
  if (clean === 'blog') return ROUTES.blog
  if (clean === 'contacto' || clean === 'contact') return ROUTES.contact
  return `/${clean}` as `/${string}`
}

function mapSupabaseUser(supabaseUser: any): AuthUser {
  const email = String(supabaseUser?.email || '')
  const metaName = supabaseUser?.user_metadata?.name || supabaseUser?.user_metadata?.full_name
  return {
    id: supabaseUser.id,
    username: email.split('@')[0],
    name: metaName || email.split('@')[0],
    email,
    role: 'Super Admin',
    isProjectAdmin: true,
    loginAt: new Date().toISOString(),
  }
}

function hasStoredSessionHint(): boolean {
  try {
    localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY)
    if (localStorage.getItem(AUTH_STORAGE_KEY)) return true
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i)
      if (k && /^sb-.*-auth-token$/.test(k)) return true
    }
  } catch {
    // Ignore storage access failures
  }
  return false
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate()
  const location = useLocation()
  // SECURITY: Never hydrate authenticated admin state from localStorage before server verification.
  const [user, setUser] = useState<AuthUser | null>(null)
  const [pendingMfaChallenge, setPendingMfaChallenge] = useState<MfaChallengeState | null>(null)
  const [hasMfaEnabled, setHasMfaEnabled] = useState(false)

  const [activeView, setActiveView] = useState<'public' | 'dashboard' | 'login' | 'blog' | 'contact'>('public')
  const [activeAdminTab, setActiveAdminTab] = useState<AdminTab>('overview')
  const [isLoadingAuth, setIsLoadingAuth] = useState(true)

  const isAuthenticated = !!user

  const resolveAdminAndMfaSession = useCallback(
    async (
      supabase: any,
      authUser: any
    ): Promise<'authenticated' | 'mfa_required' | 'denied' | 'error'> => {
      try {
        const { data: aalData, error: aalErr } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
        if (aalErr) {
          setUser(null)
          setPendingMfaChallenge(null)
          localStorage.removeItem(AUTH_STORAGE_KEY)
          return 'error'
        }

        const mfaNextIsAal2 = aalData?.nextLevel === 'aal2'
        setHasMfaEnabled(Boolean(mfaNextIsAal2))

        if (aalData?.currentLevel === 'aal1' && mfaNextIsAal2) {
          const { data: profileRows, error: profileErr } = await supabase
            .from('admin_profiles')
            .select('is_project_admin')
            .eq('user_id', authUser.id)
            .limit(1)

          if (profileErr) {
            setUser(null)
            setPendingMfaChallenge(null)
            localStorage.removeItem(AUTH_STORAGE_KEY)
            return 'error'
          }

          const isProjectAdmin = Boolean(
            Array.isArray(profileRows) && profileRows[0]?.is_project_admin === true
          )
          if (!isProjectAdmin) {
            setUser(null)
            setPendingMfaChallenge(null)
            setHasMfaEnabled(false)
            localStorage.removeItem(AUTH_STORAGE_KEY)
            await supabase.auth.signOut().catch(() => {})
            return 'denied'
          }

          const { data: factorsData, error: factorsErr } = await supabase.auth.mfa.listFactors()
          if (factorsErr) {
            setUser(null)
            setPendingMfaChallenge(null)
            localStorage.removeItem(AUTH_STORAGE_KEY)
            return 'error'
          }

          const verifiedTotp = factorsData?.totp?.find((f: any) => f?.status === 'verified')
          if (verifiedTotp?.id) {
            setUser(null)
            localStorage.removeItem(AUTH_STORAGE_KEY)
            setPendingMfaChallenge({
              factorId: verifiedTotp.id,
              email: String(authUser.email || ''),
            })
            return 'mfa_required'
          }

          // Fail-closed: AAL1 -> AAL2 indicated, do not proceed without a resolvable verified TOTP factor
          setUser(null)
          setPendingMfaChallenge(null)
          localStorage.removeItem(AUTH_STORAGE_KEY)
          return 'error'
        }
      } catch {
        setUser(null)
        setPendingMfaChallenge(null)
        localStorage.removeItem(AUTH_STORAGE_KEY)
        return 'error'
      }

      const { verifyAdminFromServer } = await import('../services/adminRole')
      const role = await verifyAdminFromServer(authUser.id)

      if (!role.isAdmin) {
        setUser(null)
        setPendingMfaChallenge(null)
        setHasMfaEnabled(false)
        localStorage.removeItem(AUTH_STORAGE_KEY)
        if (!role.checkFailed) {
          await supabase.auth.signOut().catch(() => {})
          return 'denied'
        }
        return 'error'
      }

      setPendingMfaChallenge(null)
      setUser(mapSupabaseUser(authUser))
      localStorage.setItem(AUTH_STORAGE_KEY, '1')
      return 'authenticated'
    },
    []
  )

  const refreshMfaStatus = useCallback(async () => {
    try {
      const { default: supabase } = await import('../services/supabase')
      const { data: factorsData } = await supabase.auth.mfa.listFactors()
      const hasVerified = Boolean(factorsData?.totp?.some((f: any) => f?.status === 'verified'))
      setHasMfaEnabled(hasVerified)
    } catch {
      // Ignore
    }
  }, [])

  // Check Supabase server session when a session hint exists or on protected/auth routes
  useEffect(() => {
    let isMounted = true
    let unsubscribe: (() => void) | null = null

    const path = location.pathname.toLowerCase()
    const isAuthOrAdminRoute =
      path === ROUTES.login ||
      path === ROUTES.dashboard ||
      path === '/admin' ||
      Boolean(ADMIN_TAB_ROUTES[path])
    const hasSessionHint = hasStoredSessionHint()

    if (!hasSessionHint && !isAuthOrAdminRoute) {
      setIsLoadingAuth(false)
      return () => {
        isMounted = false
      }
    }

    if (!user) {
      setIsLoadingAuth(true)
    }

    const checkSupabaseSession = async () => {
      try {
        const { default: supabase } = await import('../services/supabase')
        if (!isMounted) return

        const { data } = await supabase.auth.getUser()
        if (isMounted) {
          if (data?.user) {
            await resolveAdminAndMfaSession(supabase, data.user)
          } else {
            setUser(null)
            setPendingMfaChallenge(null)
            setHasMfaEnabled(false)
            localStorage.removeItem(AUTH_STORAGE_KEY)
          }
        }

        const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
          if (!isMounted) return
          if (event === 'SIGNED_OUT') {
            setUser(null)
            setPendingMfaChallenge(null)
            setHasMfaEnabled(false)
            localStorage.removeItem(AUTH_STORAGE_KEY)
          } else if (
            (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'MFA_CHALLENGE_VERIFIED') &&
            session?.user
          ) {
            resolveAdminAndMfaSession(supabase, session.user).catch(() => {})
          }
        })
        unsubscribe = () => authListener?.subscription?.unsubscribe()
      } catch (err) {
        console.warn('Supabase session check warning:', err)
      } finally {
        if (isMounted) setIsLoadingAuth(false)
      }
    }

    checkSupabaseSession()

    return () => {
      isMounted = false
      if (unsubscribe) {
        unsubscribe()
      }
    }
  }, [location.pathname, resolveAdminAndMfaSession])

  // Sincronizar estado de vista con la ruta activa (react-router BrowserRouter).
  useEffect(() => {
    const path = location.pathname.toLowerCase()

    const tabRoute = ADMIN_TAB_ROUTES[path]
    if (tabRoute) {
      setActiveAdminTab(tabRoute)
      if (isLoadingAuth && !user) return
      if (user) {
        setActiveView('dashboard')
        if (path !== ROUTES.dashboard) navigate(ROUTES.dashboard, { replace: true })
      } else {
        setActiveView('login')
        navigate(ROUTES.login, { replace: true })
      }
      return
    }

    if (path === ROUTES.dashboard || path === '/admin') {
      if (isLoadingAuth && !user) return
      if (user) {
        setActiveView('dashboard')
      } else {
        setActiveView('login')
        navigate(ROUTES.login, { replace: true })
      }
      return
    }

    if (path === ROUTES.login) {
      if (isLoadingAuth && !user) return
      if (user) {
        setActiveView('dashboard')
        navigate(ROUTES.dashboard, { replace: true })
      } else {
        setActiveView('login')
      }
      return
    }

    if (path === ROUTES.blog) {
      setActiveView('blog')
      return
    }

    if (path === ROUTES.contact || path === '/contact') {
      setActiveView('contact')
      return
    }

    if (path === ROUTES.public) {
      setActiveView('public')
    }
  }, [location.pathname, user, isLoadingAuth, navigate])

  const login = async (
    emailOrUser: string,
    pass: string,
    captchaToken?: string | null
  ): Promise<{ success: boolean; mfaRequired?: boolean; error?: string }> => {
    const cleanInput = (emailOrUser || '').trim()
    const cleanPass = (pass || '').trim()

    if (!cleanInput || !cleanPass) {
      return { success: false, error: 'Por favor ingresa tu correo de administrador y contraseña.' }
    }

    try {
      const { default: supabase } = await import('../services/supabase')
      const emailToTry = cleanInput.includes('@') ? cleanInput : `${cleanInput}@foschidesk.io`
      const cleanCaptcha = (captchaToken || '').trim()
      const res = await supabase.auth.signInWithPassword({
        email: emailToTry,
        password: cleanPass,
        ...(cleanCaptcha ? { options: { captchaToken: cleanCaptcha } } : {}),
      })

      if (res.error) {
        const msg = res.error.message || 'Error al autenticar'
        const lower = msg.toLowerCase()
        if (lower.includes('captcha')) {
          return {
            success: false,
            error:
              'Supabase Auth tiene activa la protección CAPTCHA. Configurá VITE_TURNSTILE_SITE_KEY en el frontend (coincidiendo con la Secret Key de Supabase) o desactivá "Enable Captcha protection" en Supabase → Authentication → Attack Protection.',
          }
        }
        if (lower.includes('invalid') || lower.includes('credentials')) {
          return { success: false, error: 'Credenciales incorrectas. Verifica tu correo de administrador y contraseña.' }
        }
        if (lower.includes('not confirmed') || lower.includes('email verification')) {
          return { success: false, error: 'Tu correo aún no ha sido verificado. Revisa tu bandeja de entrada.' }
        }
        return { success: false, error: msg }
      }

      if (res.data?.user) {
        const status = await resolveAdminAndMfaSession(supabase, res.data.user)
        if (status === 'error') {
          return {
            success: false,
            error: 'No fue posible confirmar tus permisos de administrador con el servidor. Intenta nuevamente.',
          }
        }
        if (status === 'denied') {
          return {
            success: false,
            error: 'Acceso denegado: Esta cuenta no posee permisos de administrador para acceder al dashboard.',
          }
        }
        if (status === 'mfa_required') {
          return { success: true, mfaRequired: true }
        }

        setActiveView('dashboard')
        navigate(ROUTES.dashboard)
        return { success: true }
      }

      return { success: false, error: 'No se recibió la sesión del usuario administrador.' }
    } catch (err: any) {
      console.error('Error during admin sign in:', err)
      return {
        success: false,
        error: err?.message || 'Error de conexión con el servicio de autenticación.',
      }
    }
  }

  const verifyMfaLogin = async (code: string): Promise<{ success: boolean; error?: string }> => {
    const cleanCode = (code || '').replace(/\s+/g, '')
    if (!/^\d{6}$/.test(cleanCode)) {
      return { success: false, error: 'Ingresá el código de 6 dígitos de tu app autenticadora.' }
    }

    try {
      const { default: supabase } = await import('../services/supabase')
      let factorId = pendingMfaChallenge?.factorId

      if (!factorId) {
        const { data: factorsData } = await supabase.auth.mfa.listFactors()
        factorId = factorsData?.totp?.find((f: any) => f?.status === 'verified')?.id
      }

      if (!factorId) {
        return { success: false, error: 'No se encontró un factor 2FA activo para verificar.' }
      }

      const verifyRes = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code: cleanCode,
      })

      if (verifyRes.error) {
        return { success: false, error: 'Código 2FA inválido o expirado. Intentá nuevamente.' }
      }

      const { data: userData } = await supabase.auth.getUser()
      if (!userData?.user) {
        return { success: false, error: 'Sesión expirada. Volvé a iniciar sesión.' }
      }

      const status = await resolveAdminAndMfaSession(supabase, userData.user)
      if (status !== 'authenticated') {
        return { success: false, error: 'No fue posible completar la verificación de seguridad.' }
      }

      setActiveView('dashboard')
      navigate(ROUTES.dashboard)
      return { success: true }
    } catch (err: any) {
      return { success: false, error: err?.message || 'Error al validar código 2FA.' }
    }
  }

  const cancelMfaLogin = async (): Promise<void> => {
    try {
      const { default: supabase } = await import('../services/supabase')
      await supabase.auth.signOut()
    } catch {
      // Ignore
    } finally {
      setPendingMfaChallenge(null)
      setHasMfaEnabled(false)
      setUser(null)
      localStorage.removeItem(AUTH_STORAGE_KEY)
    }
  }

  const signUp = async (
    _email: string,
    _pass: string,
    _name?: string
  ): Promise<{ success: boolean; requireVerification?: boolean; error?: string }> => {
    return {
      success: false,
      error: 'El registro público de cuentas está deshabilitado. El acceso al panel está restringido exclusivamente a administradores autorizados.',
    }
  }

  const verifyEmail = async (
    email: string,
    code: string
  ): Promise<{ success: boolean; mfaRequired?: boolean; error?: string }> => {
    try {
      const { default: supabase } = await import('../services/supabase')
      const res = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code.trim(),
        type: 'email',
      })

      if (res.error) {
        return { success: false, error: res.error.message || 'Código de verificación inválido o expirado.' }
      }

      const currentUser = await supabase.auth.getUser()
      if (currentUser.data?.user) {
        const status = await resolveAdminAndMfaSession(supabase, currentUser.data.user)
        if (status === 'error') {
          return {
            success: false,
            error: 'No fue posible confirmar tus permisos de administrador con el servidor.',
          }
        }
        if (status === 'denied') {
          return {
            success: false,
            error: 'Acceso denegado: esta cuenta no posee permisos de administrador.',
          }
        }
        if (status === 'mfa_required') {
          return { success: true, mfaRequired: true }
        }
        setActiveView('dashboard')
      }

      return { success: true }
    } catch (err: any) {
      return { success: false, error: err?.message || 'Error al verificar correo.' }
    }
  }

  const logout = async () => {
    try {
      const { default: supabase } = await import('../services/supabase')
      await supabase.auth.signOut()
    } catch (err) {
      console.warn('Error during Supabase signOut:', err)
    } finally {
      setUser(null)
      setPendingMfaChallenge(null)
      setHasMfaEnabled(false)
      localStorage.removeItem(AUTH_STORAGE_KEY)
      localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY)
      setActiveView('public')
      navigate(ROUTES.public)
    }
  }

  const openAdmin = (tab: AdminTab = 'overview') => {
    setActiveAdminTab(tab)
    if (user) {
      setActiveView('dashboard')
      navigate(ROUTES.dashboard)
    } else {
      setActiveView('login')
      navigate(ROUTES.login)
    }
  }

  const requestPasswordReset = async (
    email: string,
    captchaToken?: string | null
  ): Promise<PasswordResetResponse> => {
    const { default: authService } = await import('../services/authService')
    return authService.requestPasswordReset(email, captchaToken)
  }

  const confirmPasswordReset = async (params: {
    email: string
    code: string
    newPassword: string
    captchaToken?: string | null
  }): Promise<PasswordResetConfirmResponse> => {
    const { default: authService } = await import('../services/authService')
    return authService.confirmPasswordReset(params)
  }

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        user,
        activeView,
        activeAdminTab,
        setActiveView,
        setActiveAdminTab,
        login,
        verifyMfaLogin,
        cancelMfaLogin,
        pendingMfaChallenge,
        hasMfaEnabled,
        refreshMfaStatus,
        signUp,
        verifyEmail,
        requestPasswordReset,
        confirmPasswordReset,
        logout,
        openAdmin,
        isLoadingAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
