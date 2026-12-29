import { apiRequest } from '@/lib/api-client'

export type EmailLocale = 'uk' | 'en'
export type EmailAudience = 'guest' | 'staff'

export type EmailTemplateSummary = {
  key: string
  audience: EmailAudience
  titleUk: string
  descriptionUk: string
  ctaApplicable: boolean
  layout: 'security' | 'hospitality'
  locales: Record<EmailLocale, { customized: boolean; updatedAt: string | null; updatedByName: string | null }>
}

export type EmailTemplateVariable = {
  key: string
  labelUk: string
  required: boolean
}

export type EmailTemplateContent = {
  subject: string
  heading: string
  body: string
  ctaLabel: string | null
  signature: string
}

export type EmailTemplateDetail = EmailTemplateContent & {
  key: string
  audience: EmailAudience
  locale: EmailLocale
  titleUk: string
  descriptionUk: string
  ctaApplicable: boolean
  layout: 'security' | 'hospitality'
  variables: EmailTemplateVariable[]
  customized: boolean
  updatedAt: string | null
  updatedByName: string | null
  defaults: EmailTemplateContent
}

export type EmailPreview = {
  subject: string
  text: string
  html: string
  sample: true
}

export type EmailBranding = {
  displayName: string
  phone: string | null
  email: string | null
  logoUrl: string | null
  colorWood: string
  colorClay: string
  colorLinen: string
  colorBeige: string
  websiteUrl: string | null
  instagramUrl: string | null
  signature: string | null
  updatedAt: string | null
  updatedByName: string | null
  approvedLogoFiles: string[]
}

export function listEmailTemplates(signal?: AbortSignal) {
  return apiRequest<{ templates: EmailTemplateSummary[] }>('/api/admin/email-templates', { signal })
}

export function getEmailTemplate(key: string, locale: EmailLocale, signal?: AbortSignal) {
  return apiRequest<EmailTemplateDetail>(`/api/admin/email-templates/${encodeURIComponent(key)}?locale=${locale}`, { signal })
}

export function updateEmailTemplate(key: string, locale: EmailLocale, content: EmailTemplateContent) {
  return apiRequest<EmailTemplateDetail>(`/api/admin/email-templates/${encodeURIComponent(key)}`, {
    method: 'PATCH',
    body: { locale, ...content },
  })
}

export function previewEmailTemplate(
  key: string,
  locale: EmailLocale,
  content: EmailTemplateContent,
  signal?: AbortSignal,
) {
  return apiRequest<EmailPreview>(`/api/admin/email-templates/${encodeURIComponent(key)}/preview`, {
    method: 'POST',
    body: { locale, ...content },
    signal,
  })
}

export function restoreEmailTemplate(key: string, locale: EmailLocale) {
  return apiRequest<EmailTemplateDetail>(`/api/admin/email-templates/${encodeURIComponent(key)}/restore`, {
    method: 'POST',
    body: { locale },
  })
}

export function sendTestEmail(key: string, locale: EmailLocale) {
  return apiRequest<{ sent: true }>(`/api/admin/email-templates/${encodeURIComponent(key)}/test`, {
    method: 'POST',
    body: { locale },
  })
}

export function getEmailBranding(signal?: AbortSignal) {
  return apiRequest<EmailBranding>('/api/admin/email-branding', { signal })
}

export function updateEmailBranding(patch: {
  logoUrl?: string | null
  colorWood?: string
  colorClay?: string
  colorLinen?: string
  colorBeige?: string
  websiteUrl?: string | null
  instagramUrl?: string | null
  signature?: string | null
}) {
  return apiRequest<EmailBranding>('/api/admin/email-branding', { method: 'PATCH', body: patch })
}
