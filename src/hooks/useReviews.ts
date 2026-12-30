import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  cancelReviewInvitation,
  commitHistoricalFile,
  createReviewInvitation,
  applyChoiceChanges,
  getChoiceRuns,
  getChoiceStatus,
  previewChoiceChanges,
  getGuestReviews,
  getReview,
  getReviewAnalytics,
  getReviewInvitations,
  getReviews,
  moderateReview,
  previewHistoricalFile,
  replyToReview,
  resendReviewInvitation,
  reviewAnalyticsQueryKey,
  reviewGuestQueryKey,
  reviewInvitationsQueryKey,
  reviewListQueryKey,
} from '@/api/reviews'
import { errorMessage } from '@/lib/errors'
import { OPERATIONAL_STALE_TIME } from '@/lib/queryClient'
import type { InvitationFilters, ReviewListFilters } from '@/lib/reviews'

function notify(error: unknown) {
  toast.error(errorMessage(error))
}

export function useReviewAnalytics(enabled = true) {
  return useQuery({
    queryKey: reviewAnalyticsQueryKey,
    queryFn: ({ signal }) => getReviewAnalytics(signal),
    enabled,
    staleTime: OPERATIONAL_STALE_TIME,
  })
}

export function useReviewCatalogTotal(enabled = true) {
  return useQuery({
    queryKey: [...reviewListQueryKey, 'total'],
    queryFn: ({ signal }) => getReviews({ page: 1, pageSize: 1 }, signal),
    enabled,
    staleTime: OPERATIONAL_STALE_TIME,
  })
}

export function useReviewList(filters: ReviewListFilters, enabled = true) {
  return useQuery({
    queryKey: [...reviewListQueryKey, filters],
    queryFn: ({ signal }) => getReviews(filters, signal),
    enabled,
    staleTime: OPERATIONAL_STALE_TIME,
    placeholderData: (previous) => previous,
  })
}

export function useReviewDetail(id: string, enabled = true) {
  return useQuery({
    queryKey: ['reviews', 'detail', id],
    queryFn: ({ signal }) => getReview(id, signal),
    enabled: Boolean(id) && enabled,
    staleTime: OPERATIONAL_STALE_TIME,
  })
}

export function useGuestReviews(guestId: string, enabled = true) {
  return useQuery({
    queryKey: [...reviewGuestQueryKey, guestId],
    queryFn: ({ signal }) => getGuestReviews(guestId, signal),
    enabled: Boolean(guestId) && enabled,
    staleTime: OPERATIONAL_STALE_TIME,
  })
}

export function useReviewInvitations(filters: InvitationFilters, enriched: boolean, enabled = true) {
  return useQuery({
    queryKey: [...reviewInvitationsQueryKey, enriched ? 'enriched' : 'legacy', filters],
    queryFn: ({ signal }) => getReviewInvitations(filters, enriched, signal),
    enabled,
    staleTime: OPERATIONAL_STALE_TIME,
    placeholderData: (previous) => previous,
  })
}

export function useChoiceStatus(enabled = true) {
  return useQuery({
    queryKey: ['choice-status'],
    queryFn: ({ signal }) => getChoiceStatus(signal),
    enabled,
    staleTime: OPERATIONAL_STALE_TIME,
  })
}

export function useChoiceRuns(enabled = true) {
  return useQuery({
    queryKey: ['choice-runs'],
    queryFn: ({ signal }) => getChoiceRuns(signal),
    enabled,
    staleTime: OPERATIONAL_STALE_TIME,
  })
}

export function usePreviewChoiceChanges() {
  return useMutation({
    mutationFn: (continuation?: { customerOffset: number | null; feedbackOffset: number | null } | null) =>
      previewChoiceChanges(continuation),
  })
}

export function useApplyChoiceChanges() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { planDigest: string; expiresAt: string }) => {
      await applyChoiceChanges(input.planDigest, input.expiresAt)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['choice-status'] })
      void queryClient.invalidateQueries({ queryKey: ['choice-runs'] })
      toast.success('Зміни ChoiceQR застосовано')
    },
  })
}

function useRefreshReviews() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['reviews'] })
    void queryClient.invalidateQueries({ queryKey: reviewGuestQueryKey })
  }
}

export function useModerateReview(id: string) {
  const refresh = useRefreshReviews()
  return useMutation({
    mutationFn: (input: { publicationStatus: 'PUBLISHED' | 'HIDDEN' | 'REJECTED'; note?: string }) =>
      moderateReview(id, input.publicationStatus, input.note),
    onSuccess: () => {
      refresh()
      toast.success('Статус публікації оновлено')
    },
    onError: notify,
  })
}

export function useReplyToReview(id: string) {
  const refresh = useRefreshReviews()
  return useMutation({
    mutationFn: (text: string) => replyToReview(id, text),
    onSuccess: () => {
      refresh()
      toast.success('Відповідь збережено')
    },
    onError: notify,
  })
}

export function useCreateInvitation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createReviewInvitation,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: reviewInvitationsQueryKey })
    },
    onError: notify,
  })
}

export function useResendInvitation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: resendReviewInvitation,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: reviewInvitationsQueryKey })
      toast.success('Запрошення знову заплановано')
    },
    onError: notify,
  })
}

export function useCancelInvitation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: cancelReviewInvitation,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: reviewInvitationsQueryKey })
      toast.success('Запрошення скасовано')
    },
    onError: notify,
  })
}

export function usePreviewImport() {
  return useMutation({ mutationFn: (input: { kind: 'csv' | 'xlsx'; payload: string }) => previewHistoricalFile(input.kind, input.payload), onError: notify })
}

export function useCommitImport() {
  const refresh = useRefreshReviews()
  return useMutation({
    mutationFn: (input: { kind: 'csv' | 'xlsx'; payload: string }) => commitHistoricalFile(input.kind, input.payload),
    onSuccess: () => {
      refresh()
      toast.success('Імпорт підтверджено')
    },
    onError: notify,
  })
}
