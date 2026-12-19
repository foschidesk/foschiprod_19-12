import {
  LayoutDashboard,
  Bot,
  History,
  BookOpen,
  Key,
  Database,
  Users,
  UserCheck,
  FolderGit2,
  Mail,
  Palette,
  Loader2,
  type LucideIcon,
} from 'lucide-react'
import type { AdminTab } from '../../../context/AuthContext'

export interface AdminStats {
  totalGenerated: number
  completed: number
  errors: number
  groqCount: number
  geminiCount: number
  avgTimeMs: number
  blogArticlesCount: number
  leadsCount: number
  newLeadsCount: number
  projectsCount: number
  newsletterCount: number
}

export interface AdminNavItem {
  id: AdminTab
  label: string
  icon: LucideIcon
  badge?: string
}

export const INITIAL_ADMIN_STATS: AdminStats = {
  totalGenerated: 0,
  completed: 0,
  errors: 0,
  groqCount: 0,
  geminiCount: 0,
  avgTimeMs: 0,
  blogArticlesCount: 0,
  leadsCount: 0,
  newLeadsCount: 0,
  projectsCount: 0,
  newsletterCount: 0,
}

export function buildAdminNavItems(stats: AdminStats): AdminNavItem[] {
  return [
    { id: 'overview', label: 'Resumen General', icon: LayoutDashboard },
    {
      id: 'projects',
      label: 'Proyectos',
      icon: FolderGit2,
      badge: stats.projectsCount > 0 ? stats.projectsCount.toString() : undefined,
    },
    { id: 'users', label: 'Gestión de Usuarios', icon: UserCheck, badge: 'Roles' },
    {
      id: 'leads',
      label: 'Clientes y Leads',
      icon: Users,
      badge:
        stats.newLeadsCount > 0
          ? `${stats.newLeadsCount} nuevos`
          : stats.leadsCount > 0
            ? stats.leadsCount.toString()
            : undefined,
    },
    {
      id: 'newsletter',
      label: 'Newsletter',
      icon: Mail,
      badge: stats.newsletterCount > 0 ? stats.newsletterCount.toString() : undefined,
    },
    { id: 'generator', label: 'Generador de IA', icon: Bot, badge: 'IA Suite' },
    { id: 'history', label: 'Historial de IA', icon: History, badge: stats.totalGenerated.toString() },
    { id: 'blog', label: 'Artículos en Blog', icon: BookOpen, badge: stats.blogArticlesCount.toString() },
    { id: 'appearance', label: 'Apariencia y Estilos', icon: Palette, badge: 'Tema' },
    { id: 'database', label: 'Base de Datos', icon: Database, badge: 'PostgreSQL' },
    { id: 'apiconfig', label: 'Configuración APIs', icon: Key },
  ]
}

export function formatCreationDate(dateStr?: string): string {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function AdminTabFallback({ isDark, compact = false }: { isDark: boolean; compact?: boolean }) {
  return (
    <div
      className={`rounded-2xl border flex items-center justify-center ${compact ? 'py-10' : 'py-20'} ${
        isDark
          ? 'bg-gray-900/50 border-gray-800 text-gray-400'
          : 'bg-white border-slate-200 text-slate-500 shadow-xs'
      }`}
    >
      <div className="flex items-center gap-3 text-xs font-medium">
        <Loader2 className="w-5 h-5 text-cyan-500 animate-spin" />
        <span>Cargando módulo...</span>
      </div>
    </div>
  )
}
