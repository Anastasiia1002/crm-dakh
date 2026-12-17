import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createGuestForChoiceIdentity, linkChoiceIdentity, listChoiceIdentities } from '@/api/choice-identities'
import { OPERATIONAL_STALE_TIME } from '@/lib/queryClient'

export function useChoiceIdentities(query: { status?: 'UNRESOLVED' | 'CONFLICT'; page: number }) {
  return useQuery({
    queryKey: ['choice-identities', query],
    queryFn: ({ signal }) => listChoiceIdentities({ ...query, pageSize: 20 }, signal),
    staleTime: OPERATIONAL_STALE_TIME,
  })
}

export function useResolveChoiceIdentity() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { externalCustomerId: string; guestId?: string }) =>
      input.guestId ? linkChoiceIdentity(input.externalCustomerId, input.guestId) : createGuestForChoiceIdentity(input.externalCustomerId),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['choice-identities'] })
      void client.invalidateQueries({ queryKey: ['admin-guests'] })
      void client.invalidateQueries({ queryKey: ['admin-guest'] })
    },
  })
}
