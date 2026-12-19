export type {
  BlogArticle,
  GeneratedArticle,
  ContactMessage,
  LeadsCounts,
  LeadsPaginatedResult,
  NewsletterSubscriber,
  SiteAnalyticsRecord,
  AnalyticsSummary,
  AdminDashboardStats,
  AdminDashboardOverview,
} from './backend/types'

export { blogService } from './backend/blogService'
export { aiGenerationService } from './backend/aiGenerationService'
export { contactService } from './backend/contactService'
export { newsletterService } from './backend/newsletterService'
export { analyticsService } from './backend/analyticsService'
export { initializeDatabase, adminOverviewService } from './backend/overviewService'

export { projectService } from './projectService'
export type {
  Project,
  ProjectStatus,
  ProjectPriority,
  ProjectCategory,
  CreateProjectInput,
} from './projectService'
