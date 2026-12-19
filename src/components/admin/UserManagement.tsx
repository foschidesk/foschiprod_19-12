import { useState, useEffect, useMemo, useId, useRef } from 'react'
import {
  Users,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Search,
  Filter,
  RefreshCw,
  Mail,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  Copy,
  Check,
  Loader2,
  UserCheck,
  UserX,
  Lock,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import { useToast } from '../../context/ToastContext'
import { useAccessibleModal } from '../../hooks/useAccessibleModal'
import userService, { ManagedUser } from '../../services/userService'
import AdminSecurityPanel from './AdminSecurityPanel'

export default function UserManagement() {
  const { user: currentAuthUser } = useAuth()
  const { theme } = useTheme()
  const toast = useToast()
  const isDark = theme === 'dark'

  const [users, setUsers] = useState<ManagedUser[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | 'admins' | 'standard'>('all')

  // Action states
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null)
  const [confirmModal, setConfirmModal] = useState<{
    user: ManagedUser
    newAdminState: boolean
  } | null>(null)
  const confirmModalRef = useRef<HTMLDivElement>(null)
  useAccessibleModal(Boolean(confirmModal), confirmModalRef, () => setConfirmModal(null))

  // Clipboard copy feedback
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null)

  const searchInputId = useId()

  // Fetch users on mount
  const fetchUsers = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true)
    else setLoading(true)
    setError(null)

    try {
      const res = await userService.listUsers()
      if (res.error) {
        setError(res.error)
      } else {
        setUsers(res.data)
      }
    } catch (err: any) {
      setError(err?.message || 'Error inesperado al conectar con el servidor.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [])

  // Require explicit confirmation before granting or revoking admin rights
  const handleToggleAdmin = (targetUser: ManagedUser, makeAdmin: boolean) => {
    setConfirmModal({ user: targetUser, newAdminState: makeAdmin })
  }

  const executeRoleChange = async (userId: string, makeAdmin: boolean, userEmail: string) => {
    setUpdatingUserId(userId)
    setError(null)
    setSuccessMsg(null)

    try {
      const res = await userService.toggleAdminRole(userId, makeAdmin)
      if (!res.success) {
        const msg = res.error || 'No fue posible actualizar los permisos del usuario.'
        setError(msg)
        toast.error(msg)
      } else {
        const okMsg = makeAdmin
          ? `Se han otorgado permisos de administrador a ${userEmail}.`
          : `Se han revocado los permisos de administrador a ${userEmail}.`
        setSuccessMsg(okMsg)
        toast.success(okMsg)
        // Optimistic / update state
        setUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, is_project_admin: makeAdmin } : u))
        )
        // Auto-dismiss success notification
        setTimeout(() => setSuccessMsg(null), 4000)
      }
    } catch (err: any) {
      const msg = err?.message || 'Error al comunicarse con la base de datos.'
      setError(msg)
      toast.error(msg)
    } finally {
      setUpdatingUserId(null)
      setConfirmModal(null)
    }
  }

  const handleCopyEmail = (email: string) => {
    navigator.clipboard.writeText(email)
    setCopiedEmail(email)
    toast.info(`Correo copiado: ${email}`)
    setTimeout(() => setCopiedEmail(null), 2000)
  }

  // Filtered list
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      // Role filter
      if (roleFilter === 'admins' && !u.is_project_admin) return false
      if (roleFilter === 'standard' && u.is_project_admin) return false

      // Search term
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase().trim()
        const matchesEmail = u.email.toLowerCase().includes(q)
        const matchesName = u.name.toLowerCase().includes(q)
        if (!matchesEmail && !matchesName) return false
      }

      return true
    })
  }, [users, roleFilter, searchTerm])

  // Metrics
  const stats = useMemo(() => {
    const total = users.length
    const admins = users.filter((u) => u.is_project_admin).length
    const standard = total - admins
    const verified = users.filter((u) => u.email_verified).length
    return { total, admins, standard, verified }
  }, [users])

  // Get user avatar initials
  const getInitials = (name: string, email: string) => {
    if (name && name.trim()) {
      const parts = name.trim().split(' ')
      if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      return name.slice(0, 2).toUpperCase()
    }
    return email.slice(0, 2).toUpperCase()
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Banner */}
      <div className={`p-6 sm:p-8 rounded-3xl border transition-all ${
        isDark
          ? 'bg-gradient-to-br from-gray-900/90 via-gray-900/70 to-gray-950/90 border-gray-800'
          : 'bg-gradient-to-br from-white via-slate-50 to-cyan-50/40 border-slate-200 shadow-sm'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-cyan-500/20 shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className={`text-xl sm:text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Gestión de Usuarios y Roles
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
                  PostgreSQL Auth
                </span>
              </div>
              <p className={`text-xs sm:text-sm mt-1 leading-relaxed ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                Supervisa las cuentas de usuario registradas y administra los privilegios de administrador mediante control de acceso directo.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => fetchUsers(true)}
              disabled={refreshing || loading}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold border flex items-center gap-2 transition-all ${
                isDark
                  ? 'bg-gray-800/80 hover:bg-gray-700 border-gray-700 text-gray-200'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 shadow-xs'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-cyan-400' : ''}`} />
              <span>{refreshing ? 'Actualizando...' : 'Recargar'}</span>
            </button>
          </div>
        </div>

        {/* KPI Mini Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-dashed border-gray-700/40 dark:border-gray-800">
          <div className={`p-3.5 rounded-2xl border ${
            isDark ? 'bg-gray-950/40 border-gray-800/80' : 'bg-white/80 border-slate-200/80'
          }`}>
            <span className={`text-[11px] font-medium block mb-1 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              Total Registrados
            </span>
            <div className="flex items-baseline gap-2">
              <span className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {stats.total}
              </span>
              <span className="text-xs text-gray-400">cuentas</span>
            </div>
          </div>

          <div className={`p-3.5 rounded-2xl border ${
            isDark ? 'bg-cyan-950/20 border-cyan-800/30' : 'bg-cyan-50/50 border-cyan-200/60'
          }`}>
            <span className="text-[11px] font-medium block mb-1 text-cyan-600 dark:text-cyan-400">
              Administradores
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-cyan-600 dark:text-cyan-400">
                {stats.admins}
              </span>
              <span className="text-xs text-cyan-500/80">con acceso total</span>
            </div>
          </div>

          <div className={`p-3.5 rounded-2xl border ${
            isDark ? 'bg-gray-950/40 border-gray-800/80' : 'bg-white/80 border-slate-200/80'
          }`}>
            <span className={`text-[11px] font-medium block mb-1 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              Usuarios Estándar
            </span>
            <div className="flex items-baseline gap-2">
              <span className={`text-2xl font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                {stats.standard}
              </span>
              <span className="text-xs text-gray-400">sin privilegios</span>
            </div>
          </div>

          <div className={`p-3.5 rounded-2xl border ${
            isDark ? 'bg-emerald-950/20 border-emerald-800/30' : 'bg-emerald-50/50 border-emerald-200/60'
          }`}>
            <span className="text-[11px] font-medium block mb-1 text-emerald-600 dark:text-emerald-400">
              Correos Verificados
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {stats.verified}
              </span>
              <span className="text-xs text-emerald-500/80">confirmados</span>
            </div>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {error && (
        <div className={`p-4 rounded-2xl flex items-start gap-3 text-xs border animate-fade-in ${
          isDark ? 'bg-red-950/50 border-red-800/60 text-red-300' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-semibold block mb-0.5">Atención</span>
            <span>{error}</span>
          </div>
          <button
            onClick={() => setError(null)}
            className="text-xs opacity-70 hover:opacity-100 font-bold px-1.5"
          >
            ×
          </button>
        </div>
      )}

      {successMsg && (
        <div className={`p-4 rounded-2xl flex items-start gap-3 text-xs border animate-fade-in ${
          isDark ? 'bg-emerald-950/50 border-emerald-800/60 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        }`}>
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-semibold block mb-0.5">Operación Exitosa</span>
            <span>{successMsg}</span>
          </div>
          <button
            onClick={() => setSuccessMsg(null)}
            className="text-xs opacity-70 hover:opacity-100 font-bold px-1.5"
          >
            ×
          </button>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-3 ${
        isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
      }`}>
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <label htmlFor={searchInputId} className="sr-only">Buscar por nombre o correo</label>
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id={searchInputId}
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por nombre o correo..."
            className={`w-full pl-9 pr-4 py-2 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
              isDark
                ? 'bg-gray-950/80 border-gray-700 text-white placeholder-gray-500 focus:border-cyan-500 focus:ring-cyan-500/20'
                : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:ring-cyan-500/20'
            }`}
          />
        </div>

        {/* Role Filter Tabs */}
        <div className="flex items-center gap-1 w-full sm:w-auto p-1 rounded-xl bg-gray-100 dark:bg-gray-950 border border-slate-200 dark:border-gray-800">
          <button
            type="button"
            onClick={() => setRoleFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              roleFilter === 'all'
                ? 'bg-white dark:bg-gray-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-200'
            }`}
          >
            Todos ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setRoleFilter('admins')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
              roleFilter === 'admins'
                ? 'bg-cyan-500 text-white shadow-xs'
                : 'text-gray-500 hover:text-cyan-500'
            }`}
          >
            <Shield className="w-3 h-3" />
            <span>Admins ({stats.admins})</span>
          </button>
          <button
            type="button"
            onClick={() => setRoleFilter('standard')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              roleFilter === 'standard'
                ? 'bg-white dark:bg-gray-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-200'
            }`}
          >
            Estándar ({stats.standard})
          </button>
        </div>
      </div>

      {/* Users Table / Grid */}
      <div className={`rounded-3xl border overflow-hidden transition-all ${
        isDark ? 'bg-gray-900/80 border-gray-800' : 'bg-white border-slate-200 shadow-sm'
      }`}>
        {loading ? (
          <div className="py-20 text-center space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-cyan-500 mx-auto" />
            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              Consultando usuarios registrados en PostgreSQL...
            </p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-gray-500/10 flex items-center justify-center mx-auto text-gray-400">
              <Users className="w-6 h-6" />
            </div>
            <p className={`text-sm font-semibold ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
              No se encontraron usuarios
            </p>
            <p className={`text-xs max-w-sm mx-auto ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>
              {searchTerm ? 'Intenta modificar el término de búsqueda o cambia el filtro de roles.' : 'No hay cuentas registradas en este momento.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className={`border-b text-[11px] font-semibold uppercase tracking-wider ${
                  isDark
                    ? 'border-gray-800 bg-gray-950/60 text-gray-400'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}>
                  <th className="py-3.5 px-6">Usuario</th>
                  <th className="py-3.5 px-4">Estado Email</th>
                  <th className="py-3.5 px-4">Fecha Registro</th>
                  <th className="py-3.5 px-4">Rol Actual</th>
                  <th className="py-3.5 px-6 text-right">Permiso de Administrador</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/40 dark:divide-gray-800 text-xs">
                {filteredUsers.map((u) => {
                  const isCurrent = currentAuthUser?.email?.toLowerCase() === u.email.toLowerCase()
                  const isUpdating = updatingUserId === u.id
                  const formattedDate = u.created_at
                    ? new Date(u.created_at).toLocaleDateString('es-ES', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })
                    : '—'

                  return (
                    <tr
                      key={u.id}
                      className={`transition-colors ${
                        isDark ? 'hover:bg-gray-800/40' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      {/* User Info */}
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-xs shrink-0 shadow-xs ${
                            u.is_project_admin
                              ? 'bg-gradient-to-br from-cyan-500 to-blue-600 text-white'
                              : 'bg-slate-200 dark:bg-gray-800 text-slate-700 dark:text-gray-300'
                          }`}>
                            {getInitials(u.name, u.email)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className={`font-semibold truncate ${
                                isDark ? 'text-white' : 'text-slate-900'
                              }`}>
                                {u.name || u.email.split('@')[0]}
                              </span>
                              {isCurrent && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                                  Tú
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 text-gray-400">
                              <Mail className="w-3 h-3 shrink-0" />
                              <span className="font-mono text-[11px] truncate max-w-[200px]">
                                {u.email}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopyEmail(u.email)}
                                title="Copiar correo"
                                className="text-gray-400 hover:text-cyan-400 transition-colors ml-0.5"
                              >
                                {copiedEmail === u.email ? (
                                  <Check className="w-3 h-3 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Verification Status */}
                      <td className="py-4 px-4">
                        {u.email_verified ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Verificado</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                            <Clock className="w-3 h-3" />
                            <span>Pendiente</span>
                          </span>
                        )}
                      </td>

                      {/* Created At */}
                      <td className="py-4 px-4 text-gray-400">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-gray-500" />
                          <span>{formattedDate}</span>
                        </div>
                      </td>

                      {/* Role Badge */}
                      <td className="py-4 px-4">
                        {u.is_project_admin ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-gradient-to-r from-cyan-500/15 via-blue-500/15 to-indigo-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/25">
                            <ShieldCheck className="w-3.5 h-3.5 text-cyan-500" />
                            <span>Administrador</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-700">
                            <Users className="w-3.5 h-3.5 text-gray-400" />
                            <span>Usuario Estándar</span>
                          </span>
                        )}
                      </td>

                      {/* Toggle Interface */}
                      <td className="py-4 px-6 text-right">
                        <div className="inline-flex items-center gap-3">
                          <span className={`text-[11px] font-medium hidden sm:inline ${
                            u.is_project_admin
                              ? 'text-cyan-600 dark:text-cyan-400 font-semibold'
                              : 'text-gray-400'
                          }`}>
                            {u.is_project_admin ? 'Admin Activo' : 'Sin Acceso Admin'}
                          </span>

                          {/* Toggle Switch */}
                          <button
                            type="button"
                            role="switch"
                            aria-checked={u.is_project_admin}
                            disabled={isUpdating}
                            onClick={() => handleToggleAdmin(u, !u.is_project_admin)}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-cyan-500/30 disabled:opacity-50 ${
                              u.is_project_admin
                                ? 'bg-cyan-500'
                                : isDark
                                ? 'bg-gray-700'
                                : 'bg-slate-300'
                            }`}
                          >
                            <span className="sr-only">Toggle admin privileges</span>
                            <span
                              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out flex items-center justify-center ${
                                u.is_project_admin ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            >
                              {isUpdating ? (
                                <Loader2 className="w-3 h-3 animate-spin text-cyan-600" />
                              ) : u.is_project_admin ? (
                                <ShieldCheck className="w-3 h-3 text-cyan-600" />
                              ) : null}
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirmation Modal when granting or revoking admin rights */}
      {confirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmModal(null)
          }}
        >
          <div
            ref={confirmModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={confirmModal.newAdminState ? 'Confirmar rol de administrador' : 'Confirmar revocación de administrador'}
            className={`max-w-md w-full p-5 sm:p-8 rounded-3xl border shadow-2xl max-h-[92dvh] overflow-y-auto transition-all outline-none ${
              isDark ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto mb-4 ${
              confirmModal.newAdminState
                ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-500'
                : 'bg-amber-500/10 border-amber-500/20 text-amber-500'
            }`}>
              {confirmModal.newAdminState ? <ShieldCheck className="w-7 h-7" /> : <ShieldAlert className="w-7 h-7" />}
            </div>

            <h3 className="text-lg font-bold text-center mb-2">
              {confirmModal.newAdminState
                ? '¿Otorgar privilegios de Administrador?'
                : '¿Revocar privilegios de Administrador?'}
            </h3>

            <p className={`text-xs sm:text-sm text-center leading-relaxed mb-6 ${
              isDark ? 'text-gray-400' : 'text-slate-600'
            }`}>
              {confirmModal.newAdminState ? (
                <>
                  Estás a punto de otorgar acceso administrativo total a la cuenta{' '}
                  <strong className="text-cyan-500 font-mono break-all">{confirmModal.user.email}</strong>.
                  Este usuario podrá gestionar proyectos, leads, usuarios e integraciones de IA.
                </>
              ) : (
                <>
                  Estás a punto de revocar los permisos de administrador para la cuenta{' '}
                  <strong className="text-cyan-500 font-mono break-all">{confirmModal.user.email}</strong>.
                  Este usuario ya no podrá acceder al panel administrativo ni utilizar herramientas privilegiadas.
                </>
              )}
            </p>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className={`sm:flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold border transition-all ${
                  isDark
                    ? 'border-gray-700 text-gray-300 hover:bg-gray-800'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Cancelar
              </button>

              <button
                type="button"
                disabled={updatingUserId === confirmModal.user.id}
                onClick={() =>
                  executeRoleChange(confirmModal.user.id, confirmModal.newAdminState, confirmModal.user.email)
                }
                className={`sm:flex-1 py-2.5 px-4 text-white rounded-xl text-xs font-semibold shadow-md transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 ${
                  confirmModal.newAdminState
                    ? 'bg-cyan-600 hover:bg-cyan-500 shadow-cyan-600/20'
                    : 'bg-red-600 hover:bg-red-500 shadow-red-600/20'
                }`}
              >
                {confirmModal.newAdminState ? (
                  <>
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Confirmar Acceso</span>
                  </>
                ) : (
                  <>
                    <UserX className="w-3.5 h-3.5" />
                    <span>Confirmar Revocación</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Security Controls: 2FA TOTP & Log Retention */}
      <AdminSecurityPanel />

      {/* Security Footer Note */}
      <div className={`p-4 rounded-2xl border text-[11px] leading-relaxed flex items-center gap-3 ${
        isDark ? 'bg-gray-950/40 border-gray-800/80 text-gray-500' : 'bg-slate-50 border-slate-200 text-slate-500'
      }`}>
        <Lock className="w-4 h-4 text-cyan-500 shrink-0" />
        <span>
          Las modificaciones de privilegios se aplican directamente en PostgreSQL mediante la función segura <code className="text-cyan-500 font-mono">toggle_user_admin_role</code> y quedan registradas de manera inmutable en la tabla de auditoría <code className="text-cyan-500 font-mono">admin_audit_logs</code>.
        </span>
      </div>
    </div>
  )
}
