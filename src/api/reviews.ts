import { apiRequest } from '@/lib/api-client'
import { ApiError } from '@/lib/api-error'
import { parseReviewSettings, type ParsedReviewSettings, type ReviewSettingsPatch } from '@/lib/review-settings'

export const reviewSettingsQueryKey = ['review-settings'] as const
export const reviewInvitationsQueryKey = ['review-invitations'] as const

export async function getReviewSettings(): Promise<ParsedReviewSettings> {
  const body = await apiRequest<unknown>('/api/admin/reviews/settings')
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
