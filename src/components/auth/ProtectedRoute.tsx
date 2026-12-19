import React from 'react'
import { useAuth, ROUTES } from '../../context/AuthContext'
import { Navigate, useLocation } from 'react-router-dom'
import { ShieldAlert, ArrowLeft, LogOut } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'

interface ProtectedRouteProps {
  children: React.ReactNode
}

export default function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { isAuthenticated, isLoadingAuth, user, logout, setActiveView } = useAuth()
  const location = useLocation()
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  if (!isAuthenticated && isLoadingAuth) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center gap-3 ${
        isDark ? 'bg-gray-950 text-gray-300' : 'bg-slate-50 text-slate-700'
      }`}>
        <div className="w-8 h-8 rounded-full border-2 border-cyan-500/30 border-t-cyan-500 animate-spin" />
        <p className="text-xs font-medium">Verificando sesión de administrador...</p>
      </div>
    )
  }

  if (!isAuthenticated) {
    // Redirigir a la ruta de login conservando el destino original para
    // poder volver tras autenticarse (patrón estándar de react-router).
    return <Navigate to={ROUTES.login} replace state={{ from: location.pathname }} />
  }

  // Strictly enforce that only administrators can access the dashboard
  const isAdmin = user?.isProjectAdmin || user?.role?.toLowerCase().includes('admin')
  if (!isAdmin) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center p-6 ${
        isDark ? 'bg-gray-950 text-white' : 'bg-slate-50 text-slate-900'
      }`}>
        <div className={`max-w-md w-full p-8 rounded-3xl border text-center ${
          isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-slate-200 shadow-xl'
        }`}>
          <div className="w-16 h-16 mx-auto rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 mb-5">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold mb-2">Acceso No Autorizado</h2>
          <p className={`text-sm mb-6 leading-relaxed ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
            Tu cuenta (<strong>{user?.email}</strong>) no posee permisos de administrador. El acceso a este panel está restringido exclusivamente a administradores del sistema.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={() => setActiveView('public')}
              className={`w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-semibold border flex items-center justify-center gap-2 ${
                isDark ? 'border-gray-700 text-gray-300 hover:bg-gray-800' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Volver a la Web</span>
            </button>
            <button
              onClick={() => logout()}
              className="w-full sm:w-auto px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 shadow-sm"
            >
              <LogOut className="w-4 h-4" />
              <span>Cerrar Sesión</span>
            </button>
          </div>
        </div>
      </div>
    )
  }

  return <>{children}</>
}

