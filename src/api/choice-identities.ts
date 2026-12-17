import { apiRequest } from '@/lib/api-client'
import { identityQueuePath, parseChoiceIdentityPage, type ChoiceIdentityPage } from '@/lib/choice-identities'

export function listChoiceIdentities(
  query: { status?: 'UNRESOLVED' | 'CONFLICT'; page: number; pageSize: number },
  signal?: AbortSignal,
): Promise<ChoiceIdentityPage> {
  return apiRequest<unknown>(identityQueuePath(query), { signal }).then(parseChoiceIdentityPage)
}

export function linkChoiceIdentity(externalCustomerId: string, guestId: string) {
  return apiRequest(`/api/admin/reviews/external-identities/${encodeURIComponent(externalCustomerId)}/link`, {
    method: 'POST',
    body: { guestId, confirm: true },
  })
}

export function createGuestForChoiceIdentity(externalCustomerId: string) {
  return apiRequest(`/api/admin/reviews/external-identities/${encodeURIComponent(externalCustomerId)}/create-guest`, {
    method: 'POST',
    body: { confirm: true },
  })
}
