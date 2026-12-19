import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  Compass,
  FolderGit2,
  Loader2,
  Search,
  Users,
  X,
} from 'lucide-react'
import type { AdminTab } from '../../../context/AuthContext'
import adminSearchService from '../../../services/adminSearchService'
import {
  buildGlobalSearchResults,
  filterAdminCommands,
  type AdminCommandItem,
  type AdminSearchGroup,
} from '../../../utils/adminSearch'
import { useAccessibleModal } from '../../../hooks/useAccessibleModal'

interface AdminCommandPaletteProps {
  isOpen: boolean
  isDark: boolean
  onClose: () => void
  onSelectTab: (tab: AdminTab) => void
  onOpenPublicBlog: () => void
  onOpenPublicSite: () => void
}

const GROUP_LABELS: Record<AdminSearchGroup, string> = {
  navigation: 'Navegación y Acciones',
  project: 'Proyectos',
  lead: 'Clientes y Leads',
  article: 'Artículos del Blog',
}

function ItemIcon({ group }: { group: AdminSearchGroup }) {
  if (group === 'project') return <FolderGit2 className="w-4 h-4 text-indigo-500 shrink-0" />
  if (group === 'lead') return <Users className="w-4 h-4 text-emerald-500 shrink-0" />
  if (group === 'article') return <BookOpen className="w-4 h-4 text-blue-500 shrink-0" />
  return <Compass className="w-4 h-4 text-cyan-500 shrink-0" />
}

export default function AdminCommandPalette({
  isOpen,
  isDark,
  onClose,
  onSelectTab,
  onOpenPublicBlog,
  onOpenPublicSite,
}: AdminCommandPaletteProps) {
  const [query, setQuery] = useState('')
  const [remoteItems, setRemoteItems] = useState<AdminCommandItem[]>([])
  const [searching, setSearching] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  const modalRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useAccessibleModal(isOpen, modalRef, onClose)

  useEffect(() => {
    if (!isOpen) {
      setQuery('')
      setRemoteItems([])
      setSearching(false)
      setActiveIndex(0)
      return
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus()
    }, 30)
    return () => window.clearTimeout(timer)
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const clean = query.trim()
    if (clean.length < 2) {
      setRemoteItems([])
      setSearching(false)
      return
    }

    let cancelled = false
    setSearching(true)
    const timer = window.setTimeout(async () => {
      const payload = await adminSearchService.searchGlobal(clean, 5)
      if (!cancelled) {
        setRemoteItems(buildGlobalSearchResults(payload))
        setSearching(false)
      }
    }, 200)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query, isOpen])

  const commandItems = useMemo(() => filterAdminCommands(query), [query])
  const allItems = useMemo(() => [...commandItems, ...remoteItems], [commandItems, remoteItems])

  useEffect(() => {
    setActiveIndex(0)
  }, [query, remoteItems.length])

  const executeItem = (item: AdminCommandItem) => {
    onClose()
    if (item.action === 'open-public-blog') {
      onOpenPublicBlog()
      return
    }
    if (item.action === 'open-public-site') {
      onOpenPublicSite()
      return
    }
    if (item.targetTab) {
      onSelectTab(item.targetTab)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (allItems.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((prev) => (prev + 1) % allItems.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((prev) => (prev - 1 + allItems.length) % allItems.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const target = allItems[activeIndex]
      if (target) executeItem(target)
    }
  }

  if (!isOpen) return null

  const groupedOrder: AdminSearchGroup[] = ['navigation', 'project', 'lead', 'article']
  let runningIdx = -1

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center pt-[6vh] sm:pt-[10vh] px-3 sm:px-4 bg-black/70 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label="Buscador rápido del panel admin"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={`w-full max-w-2xl rounded-3xl border shadow-2xl overflow-hidden outline-none ${
          isDark
            ? 'bg-gray-900 border-gray-800 text-white'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div
          className={`flex items-center gap-3 px-5 py-4 border-b ${
            isDark ? 'border-gray-800' : 'border-slate-200'
          }`}
        >
          <Search className="w-5 h-5 text-cyan-500 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ir a pestaña, buscar proyecto, lead o artículo..."
            className={`flex-1 bg-transparent text-sm outline-none ${
              isDark ? 'text-white placeholder-gray-500' : 'text-slate-900 placeholder-slate-400'
            }`}
          />
          {searching && <Loader2 className="w-4 h-4 text-cyan-500 animate-spin shrink-0" />}
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg transition-colors ${
              isDark
                ? 'text-gray-400 hover:text-white hover:bg-gray-800'
                : 'text-slate-400 hover:text-slate-800 hover:bg-slate-100'
            }`}
            aria-label="Cerrar buscador"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[65dvh] sm:max-h-[58dvh] overflow-y-auto p-2.5 space-y-3" role="listbox">
          {allItems.length === 0 ? (
            <div className="py-12 text-center">
              <Search
                className={`w-8 h-8 mx-auto mb-2 ${isDark ? 'text-gray-600' : 'text-slate-300'}`}
              />
              <p className={`text-sm font-semibold ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                Sin coincidencias para "{query.trim()}"
              </p>
              <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
                Probá buscar por nombre de módulo, cliente, correo o título de artículo.
              </p>
            </div>
          ) : (
            groupedOrder.map((group) => {
              const items = allItems.filter((item) => item.group === group)
              if (items.length === 0) return null
              return (
                <div key={group}>
                  <div
                    className={`px-3 pb-1 text-[10px] font-bold uppercase tracking-wider ${
                      isDark ? 'text-gray-500' : 'text-slate-400'
                    }`}
                  >
                    {GROUP_LABELS[group]}
                  </div>
                  <div className="space-y-0.5">
                    {items.map((item) => {
                      runningIdx += 1
                      const itemIndex = runningIdx
                      const isActive = itemIndex === activeIndex
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onMouseEnter={() => setActiveIndex(itemIndex)}
                          onClick={() => executeItem(item)}
                          className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                            isActive
                              ? isDark
                                ? 'bg-cyan-500/15 text-white border border-cyan-500/30'
                                : 'bg-cyan-50 text-slate-900 border border-cyan-200'
                              : isDark
                                ? 'text-gray-300 border border-transparent hover:bg-gray-800/60'
                                : 'text-slate-700 border border-transparent hover:bg-slate-100'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <ItemIcon group={item.group} />
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-semibold truncate">
                                {item.title}
                              </div>
                              <div
                                className={`text-[11px] truncate ${
                                  isDark ? 'text-gray-400' : 'text-slate-500'
                                }`}
                              >
                                {item.subtitle}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {item.badge && (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                  isDark
                                    ? 'bg-gray-800 text-gray-300'
                                    : 'bg-slate-200 text-slate-700'
                                }`}
                              >
                                {item.badge}
                              </span>
                            )}
                            <ArrowRight
                              className={`w-3.5 h-3.5 transition-opacity ${
                                isActive ? 'opacity-100 text-cyan-500' : 'opacity-0'
                              }`}
                            />
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })
          )}
        </div>

        <div
          className={`px-5 py-2.5 border-t flex items-center justify-between text-[11px] ${
            isDark
              ? 'border-gray-800 bg-gray-950/60 text-gray-500'
              : 'border-slate-200 bg-slate-50 text-slate-500'
          }`}
        >
          <div className="flex items-center gap-3">
            <span>↑↓ navegar</span>
            <span>↵ abrir</span>
            <span>Esc cerrar</span>
          </div>
          <span>
            {query.trim().length < 2
              ? 'Escribí 2+ letras para buscar en PostgreSQL'
              : `${allItems.length} resultado${allItems.length === 1 ? '' : 's'}`}
          </span>
        </div>
      </div>
    </div>
  )
}
