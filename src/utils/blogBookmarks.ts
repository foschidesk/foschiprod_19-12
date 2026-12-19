const BOOKMARKS_KEY = 'foschidesk_saved_posts'

export function getSavedPostIds(): string[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

export function isPostSaved(id: string | number): boolean {
  return getSavedPostIds().includes(String(id))
}

export function toggleSavedPostId(id: string | number): { saved: boolean; all: string[] } {
  const target = String(id)
  const current = getSavedPostIds()
  const exists = current.includes(target)
  const next = exists ? current.filter((item) => item !== target) : [target, ...current]
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next))
  } catch {
    // Ignore storage quota / iframe restrictions
  }
  return { saved: !exists, all: next }
}
