export interface BlogArticle {
  id: string
  title: string
  slug: string
  excerpt: string
  content: string
  category: string
  tags: string[]
  image_emoji: string
  read_time: string
  author: string
  ai_provider: string
  is_published: boolean
  views: number
  created_at: string
  updated_at: string
}

export interface GeneratedArticle {
  id: string
  topic: string
  category: string
  title: string | null
  content: string
  ai_provider: string
  model_used: string | null
  tokens_used: number | null
  generation_time_ms: number | null
  status: string
  error_message: string | null
  created_at: string
}

export interface ContactMessage {
  id: string
  name: string
  email: string
  phone?: string | null
  service: string
  message: string
  status: 'new' | 'contacted' | 'in_progress' | 'converted' | 'archived' | string
  responded: boolean
  notes?: string | null
  created_at: string
  updated_at: string
}

export interface LeadsCounts {
  total: number
  new: number
  contacted: number
  in_progress: number
  converted: number
  archived: number
  responded: number
}

export interface LeadsPaginatedResult {
  items: ContactMessage[]
  totalFiltered: number
  counts: LeadsCounts
}

export interface NewsletterSubscriber {
  id: string
  email: string
  name?: string | null
  is_active: boolean
  subscribed_at?: string | null
  created_at?: string | null
}

export interface SiteAnalyticsRecord {
  id: string
  page: string
  event_type: string
  session_id: string | null
  user_agent?: string | null
  referrer?: string | null
  metadata?: Record<string, unknown> | null
  created_at: string
}

export interface AnalyticsSummary {
  days: number
  totalPageViews: number
  uniqueSessions: number
  totalInteractions: number
  leadsSubmitted: number
  whatsappClicks: number
  demoInteractions: number
  serviceClicks: number
  conversionRate: number
  topEvents: { eventType: string; label: string; count: number }[]
  topTargets: { label: string; count: number }[]
  dailyTrend: { date: string; label: string; views: number; interactions: number; leads: number }[]
}

export interface AdminDashboardStats {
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

export interface AdminDashboardOverview {
  stats: AdminDashboardStats
  analytics: AnalyticsSummary
}
