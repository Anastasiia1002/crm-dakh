import { apiRequest } from '@/lib/api-client'
import { ApiError } from '@/lib/api-error'
import { parseReviewSettings, type ParsedReviewSettings, type ReviewSettingsPatch } from '@/lib/review-settings'
import {
  parseChoiceRuns,
  parseChoiceStatus,
  parseGuestReviews,
  parseHistoricalCommit,
  parseHistoricalPreview,
  parseInvitation,
  parseInvitationCreate,
  parseInvitations,
  parseReviewAnalytics,
  parseReviewDetail,
  parseReviewList,
  invitationListSearch,
  reviewListSearch,
  type HistoricalCommit,
  type HistoricalPreview,
  type HistoricalRow,
  type InvitationFilters,
  type ReviewListFilters,
} from '@/lib/reviews'

export const reviewSettingsQueryKey = ['review-settings'] as const
export const reviewInvitationsQueryKey = ['review-invitations'] as const
export const reviewAnalyticsQueryKey = ['reviews', 'analytics'] as const
export const reviewListQueryKey = ['reviews', 'list'] as const
export const reviewGuestQueryKey = ['reviews', 'guest'] as const

function contract<T>(value: T | null, message: string): T {
  if (!value) throw new ApiError(message, 200, 'REVIEW_CONTRACT')
  return value
}

export async function getReviewSettings(signal?: AbortSignal): Promise<ParsedReviewSettings> {
  const body = await apiRequest<unknown>('/api/admin/reviews/settings', { signal })
  return parseReviewSettings(body)
}

export async function updateReviewSettings(patch: ReviewSettingsPatch): Promise<ParsedReviewSettings> {
  if (patch.restaurantInvitesEnabled === true) {
    throw new ApiError('Автоматичні запрошення ресторану ще недоступні.', 400, 'RESTAURANT_AUTOMATION_UNAVAILABLE')
  }
  const body = await apiRequest<unknown>('/api/admin/reviews/settings', { method: 'PATCH', body: patch })
  const parsed = parseReviewSettings(body)
  if (parsed.contract !== 'owner') {
    throw new ApiError('Сервер повернув застарілий формат налаштувань.', 200, 'REVIEW_SETTINGS_CONTRACT')
  }
  return parsed
}

export async function getReviewAnalytics(signal?: AbortSignal) {
  return contract(parseReviewAnalytics(await apiRequest<unknown>('/api/admin/reviews/analytics', { signal })), 'Сервер повернув невідомий формат огляду відгуків.')
}

export async function getReviews(filters: ReviewListFilters, signal?: AbortSignal) {
  return contract(
    parseReviewList(await apiRequest<unknown>(`/api/admin/reviews?${reviewListSearch(filters)}`, { signal })),
    'Сервер повернув невідомий формат списку відгуків.',
  )
}

export async function getReview(id: string, signal?: AbortSignal) {
  return contract(parseReviewDetail(await apiRequest<unknown>(`/api/admin/reviews/${id}`, { signal })), 'Сервер повернув невідомий формат відгуку.')
}

export async function getGuestReviews(guestId: string, signal?: AbortSignal) {
  return contract(
    parseGuestReviews(await apiRequest<unknown>(`/api/admin/reviews/guests/${guestId}`, { signal })),
    'Сервер повернув невідомий формат відгуків гостя.',
  )
}

export async function moderateReview(id: string, publicationStatus: 'PUBLISHED' | 'HIDDEN' | 'REJECTED', note?: string) {
  const body: { publicationStatus: typeof publicationStatus; note?: string } = { publicationStatus }
  if (note?.trim()) body.note = note.trim()
  await apiRequest(`/api/admin/reviews/${id}/moderation`, { method: 'POST', body })
}

export async function replyToReview(id: string, text: string) {
  await apiRequest(`/api/admin/reviews/${id}/reply`, { method: 'POST', body: { text } })
}

export async function getReviewInvitations(filters: InvitationFilters = {}, enriched = false, signal?: AbortSignal) {
  const query = invitationListSearch(filters, enriched)
  return contract(
    parseInvitations(await apiRequest<unknown>(`/api/admin/review-invitations${query ? `?${query}` : ''}`, { signal })),
    'Сервер повернув невідомий формат запрошень.',
  )
}

export async function getInvitationTemplate(kind: 'HOTEL' | 'RESTAURANT') {
  const body = await apiRequest<unknown>(`/api/admin/review-invitations/templates/${kind}`)
  if (!body || typeof body !== 'object' || !('subject' in body) || !('text' in body)) {
    throw new ApiError('Сервер повернув невідомий формат шаблону.', 200, 'REVIEW_CONTRACT')
  }
  const record = body as { subject?: unknown; text?: unknown }
  if (typeof record.subject !== 'string' || typeof record.text !== 'string') {
    throw new ApiError('Сервер повернув невідомий формат шаблону.', 200, 'REVIEW_CONTRACT')
  }
  return { subject: record.subject, text: record.text }
}

export async function createReviewInvitation(body: { bookingId: string } | { restaurantOrderId: string }) {
  if ('reviewType' in body) {
    throw new ApiError('Тип відгуку визначає сервер.', 400, 'REVIEW_TYPE_REJECTED')
  }
  return contract(
    parseInvitationCreate(await apiRequest<unknown>('/api/admin/review-invitations', { method: 'POST', body })),
    'Сервер повернув невідомий результат створення запрошення.',
  )
}

export async function resendReviewInvitation(id: string) {
  return contract(parseInvitation(await apiRequest<unknown>(`/api/admin/review-invitations/${id}/resend`, { method: 'POST' })), 'Сервер повернув невідомий результат повторного надсилання.')
}

export async function cancelReviewInvitation(id: string) {
  return contract(parseInvitation(await apiRequest<unknown>(`/api/admin/review-invitations/${id}/cancel`, { method: 'POST' })), 'Сервер повернув невідомий результат скасування.')
}

export async function previewHistoricalFile(kind: 'csv' | 'xlsx', payload: string): Promise<HistoricalPreview> {
  return contract(
    parseHistoricalPreview(await apiRequest<unknown>('/api/admin/reviews/historical/file', { method: 'POST', body: { kind, payload, commit: false } })),
    'Сервер повернув невідомий результат перевірки імпорту.',
  )
}

export async function commitHistoricalFile(kind: 'csv' | 'xlsx', payload: string): Promise<HistoricalCommit> {
  return contract(
    parseHistoricalCommit(await apiRequest<unknown>('/api/admin/reviews/historical/file', { method: 'POST', body: { kind, payload, commit: true } })),
    'Сервер повернув невідомий результат імпорту.',
  )
}

export async function previewHistoricalRows(rows: HistoricalRow[]): Promise<HistoricalPreview> {
  return contract(
    parseHistoricalPreview(await apiRequest<unknown>('/api/admin/reviews/historical/preview', { method: 'POST', body: { rows } })),
    'Сервер повернув невідомий результат перевірки рядків.',
  )
}

export async function commitHistoricalRows(rows: HistoricalRow[]): Promise<HistoricalCommit> {
  return contract(
    parseHistoricalCommit(await apiRequest<unknown>('/api/admin/reviews/historical/commit', { method: 'POST', body: { rows } })),
    'Сервер повернув невідомий результат збереження рядків.',
  )
}

export async function getChoiceStatus(signal?: AbortSignal) {
  return contract(parseChoiceStatus(await apiRequest<unknown>('/api/admin/integrations/choice/status', { signal })), 'Сервер повернув невідомий стан Choice.')
}

export async function getChoiceRuns(signal?: AbortSignal) {
  return contract(parseChoiceRuns(await apiRequest<unknown>('/api/admin/integrations/choice/runs', { signal })), 'Сервер повернув невідому історію синхронізації Choice.')
}

export async function previewChoiceChanges(continuation?: { customerOffset: number | null; feedbackOffset: number | null } | null) {
  const { parseChoiceIncrementalPreview } = await import('@/lib/choice-preview')
  return contract(
    parseChoiceIncrementalPreview(
      await apiRequest<unknown>('/api/admin/integrations/choice/preview', {
        method: 'POST',
        body: continuation
          ? {
              incremental: true,
              customersDone: continuation.customerOffset === null,
              feedbackDone: continuation.feedbackOffset === null,
              customerOffset: continuation.customerOffset ?? undefined,
              feedbackOffset: continuation.feedbackOffset ?? undefined,
            }
          : { incremental: true },
      }),
    ),
    'Сервер повернув невідомий результат перевірки змін ChoiceQR.',
  )
}

export async function applyChoiceChanges(planDigest: string, expiresAt: string) {
  return apiRequest<unknown>('/api/admin/integrations/choice/sync', {
    method: 'POST',
    body: { resource: 'CUSTOMERS', confirm: true, planDigest, expiresAt, applyPlan: true },
  })
}
