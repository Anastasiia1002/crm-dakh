import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getReviewSettings, reviewInvitationsQueryKey, reviewSettingsQueryKey, updateReviewSettings } from '@/api/reviews'
import {
  reviewSaveErrorMessage,
  type OwnerReviewSettings,
  type ParsedReviewSettings,
  type ReviewSettingsPatch,
} from '@/lib/review-settings'
import { CATALOG_STALE_TIME } from '@/lib/queryClient'

export function useReviewSettings(enabled: boolean) {
  return useQuery({
    queryKey: reviewSettingsQueryKey,
    queryFn: ({ signal }) => getReviewSettings(signal),
    enabled,
    staleTime: CATALOG_STALE_TIME,
  })
}

export function useUpdateReviewSettings(
  onSaved: (settings: OwnerReviewSettings) => void,
  mutationFn: (patch: ReviewSettingsPatch) => Promise<ParsedReviewSettings> = updateReviewSettings,
) {
  const queryClient = useQueryClient()
  const local = mutationFn !== updateReviewSettings
  return useMutation({
    mutationFn,
    onSuccess: (next) => {
      if (next.contract !== 'owner') return
      if (!local) {
        queryClient.setQueryData(reviewSettingsQueryKey, next)
        void queryClient.invalidateQueries({ queryKey: reviewSettingsQueryKey })
        void queryClient.invalidateQueries({ queryKey: reviewInvitationsQueryKey })
      }
      onSaved(next)
      toast.success('Налаштування збережено')
    },
    onError: (error) => {
      toast.error(reviewSaveErrorMessage(error))
    },
  })
}
