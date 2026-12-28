import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createInquiryReservation, getInquiry, listInquiries, updateInquiryStatus } from '@/api/inquiries'
import type { InquiryStatus } from '@/lib/inquiries'
import { OPERATIONAL_STALE_TIME } from '@/lib/queryClient'

export function useInquiries(query: { page: number; limit: number; status?: InquiryStatus }, enabled = true) {
  return useQuery({
    queryKey: ['inquiries', query],
    queryFn: ({ signal }) => listInquiries(query, signal),
    enabled,
    staleTime: OPERATIONAL_STALE_TIME,
    placeholderData: (previous) => previous,
  })
}

export function useInquiry(id: string, enabled = true) {
  return useQuery({
    queryKey: ['inquiry', id],
    queryFn: ({ signal }) => getInquiry(id, signal),
    enabled: enabled && id.length > 0,
    staleTime: OPERATIONAL_STALE_TIME,
  })
}

export function useCreateInquiryReservation(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => createInquiryReservation(id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['inquiry', id] })
      await client.invalidateQueries({ queryKey: ['inquiries'] })
      await client.invalidateQueries({ queryKey: ['admin-bookings'] })
    },
  })
}

export function useUpdateInquiryStatus(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (status: InquiryStatus) => updateInquiryStatus(id, status),
    onSuccess: async (inquiry) => {
      client.setQueryData(['inquiry', id], inquiry)
      await client.invalidateQueries({ queryKey: ['inquiries'] })
    },
  })
}
