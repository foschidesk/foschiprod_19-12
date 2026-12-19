import { Globe, LogOut, X } from 'lucide-react'
import type { AdminTab } from '../../../context/AuthContext'
import BrandLogo from '../../BrandLogo'
import ThemeToggle from '../ThemeToggle'
import type { AdminNavItem } from './adminNavConfig'

interface AdminSidebarProps {
  isDark: boolean
  navItems: AdminNavItem[]
  activeAdminTab: AdminTab
  sidebarOpen: boolean
  isCollapsed: boolean
  user: { name?: string; username?: string; email?: string } | null
  onCloseMobile: () => void
  onToggleCollapse: () => void
  onSelectTab: (tab: AdminTab) => void
  onOpenPublicSite: () => void
  onLogout: () => void
}

export default function AdminSidebar({
  isDark,
  navItems,
  activeAdminTab,
  sidebarOpen,
  isCollapsed,
  user,
  onCloseMobile,
  onToggleCollapse,
  onSelectTab,
  onOpenPublicSite,
  onLogout,
}: AdminSidebarProps) {
  return (
    <>
      {sidebarOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 md:hidden"
        />
      )}

      <aside
        className={`fixed md:sticky top-0 h-screen z-50 transition-all duration-300 border-r flex flex-col justify-between backdrop-blur-xl ${
          isDark ? 'bg-gray-900/95 border-gray-800' : 'bg-white/95 border-slate-200 shadow-sm'
        } ${sidebarOpen ? 'translate-x-0 w-72' : '-translate-x-full md:translate-x-0'} ${
          isCollapsed ? 'md:w-20' : 'md:w-64'
        }`}
      >
        <div>
          <div
            className={`p-4 border-b flex items-center justify-between ${
              isDark ? 'border-gray-800' : 'border-slate-200'
            }`}
          >
            <div className="flex items-center overflow-hidden group">
              <BrandLogo
                size="md"
                variant={isCollapsed ? 'icon' : 'full'}
                subtitle={isCollapsed ? undefined : 'Admin IA Suite'}
              />
            </div>

            <button
              onClick={onCloseMobile}
              className={`p-1 md:hidden rounded-lg transition-colors ${
                isDark ? 'text-gray-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'
              }`}
              aria-label="Cerrar menú lateral"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1.5 mt-3" aria-label="Navegación del panel">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = activeAdminTab === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? isDark
                        ? 'bg-gradient-to-r from-cyan-500/20 to-blue-600/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                        : 'bg-cyan-50 text-cyan-800 border border-cyan-300 font-semibold shadow-xs'
                      : isDark
                        ? 'text-gray-400 hover:text-gray-200 hover:bg-gray-800/60'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                  title={item.label}
                >
                  <Icon
                    className={`w-5 h-5 shrink-0 ${
                      isActive
                        ? isDark
                          ? 'text-cyan-400'
                          : 'text-cyan-600'
                        : isDark
                          ? 'text-gray-400'
                          : 'text-slate-500'
                    }`}
                  />
                  {!isCollapsed && (
                    <div className="flex-1 flex items-center justify-between truncate text-left">
                      <span className="truncate">{item.label}</span>
                      {item.badge && (
                        <span
                          className={`ml-2 px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                            isActive
                              ? isDark
                                ? 'bg-cyan-500/30 text-cyan-200'
                                : 'bg-cyan-200/70 text-cyan-800'
                              : isDark
                                ? 'bg-gray-800 text-gray-400'
                                : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              )
            })}
          </nav>
        </div>

        <div className={`p-3 border-t space-y-2 ${isDark ? 'border-gray-800' : 'border-slate-200'}`}>
          {!isCollapsed && (
            <div className="pb-1">
              <ThemeToggle showLabel className="w-full justify-between" />
            </div>
          )}

          <button
            onClick={onOpenPublicSite}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
              isDark
                ? 'text-gray-400 hover:text-cyan-300 hover:bg-gray-800/80'
                : 'text-slate-600 hover:text-cyan-700 hover:bg-slate-100'
            }`}
            title="Volver a la Web Pública"
          >
            <Globe className="w-4 h-4 shrink-0 text-cyan-500" />
            {!isCollapsed && <span>Ver Sitio Web Público</span>}
          </button>

          <div
            className={`p-2.5 rounded-xl border flex items-center justify-between ${
              isDark ? 'bg-gray-950/60 border-gray-800/80' : 'bg-slate-50 border-slate-200 shadow-xs'
            }`}
          >
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-xs font-bold text-white shrink-0 uppercase shadow-xs">
                {(user?.name || user?.email || 'AD').slice(0, 2)}
              </div>
              {!isCollapsed && (
                <div className="truncate text-left">
                  <div
                    className={`text-xs font-semibold truncate ${
                      isDark ? 'text-gray-200' : 'text-slate-800'
                    }`}
                  >
                    {user?.name || user?.username || 'Administrador'}
                  </div>
                  <div
                    className={`text-[10px] truncate ${
                      isDark ? 'text-cyan-400/80' : 'text-cyan-700'
                    }`}
                  >
                    {user?.email || 'admin@foschidesk.io'}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={onLogout}
              className={`p-1.5 rounded-lg transition-colors shrink-0 ${
                isDark
                  ? 'text-gray-400 hover:text-red-400 hover:bg-red-950/30'
                  : 'text-slate-400 hover:text-red-600 hover:bg-red-50'
              }`}
              title="Cerrar Sesión"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={onToggleCollapse}
            className={`hidden md:flex w-full items-center justify-center py-1.5 text-[11px] rounded-lg transition-colors ${
              isDark
                ? 'text-gray-500 hover:text-gray-300 hover:bg-gray-800/40'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
            }`}
          >
            {isCollapsed ? '→' : '← Colapsar Menú'}
          </button>
        </div>
      </aside>
    </>
  )
}
