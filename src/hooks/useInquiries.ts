import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  convertInquiry,
  createInquiryReservation,
  findInquiryByBookingId,
  getInquiry,
  getInquiryAvailability,
  listInquiries,
  quoteInquiry,
  replaceInquiryServices,
  saveInquiryWorkspace,
  updateInquiryStatus,
} from '@/api/inquiries'
import type { InquiryListQuery, InquiryServiceLine, InquiryStatus, InquiryWorkspacePatch } from '@/lib/inquiries'
import { OPERATIONAL_STALE_TIME } from '@/lib/queryClient'

export function useInquiries(query: InquiryListQuery, enabled = true) {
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

export function useInquiryByBookingId(bookingId: string, enabled = true) {
  return useQuery({
    queryKey: ['inquiry-by-booking', bookingId],
    queryFn: ({ signal }) => findInquiryByBookingId(bookingId, signal),
    enabled: enabled && bookingId.length > 0,
    staleTime: OPERATIONAL_STALE_TIME,
  })
}

export function useInquiryAvailability(id: string, enabled = true) {
  return useQuery({
    queryKey: ['inquiry-availability', id],
    queryFn: ({ signal }) => getInquiryAvailability(id, signal),
    enabled: enabled && id.length > 0,
    staleTime: OPERATIONAL_STALE_TIME,
  })
}

export function useInquiryQuote(id: string, enabled = true) {
  return useQuery({
    queryKey: ['inquiry-quote', id],
    queryFn: ({ signal }) => quoteInquiry(id, signal),
    enabled: enabled && id.length > 0,
    staleTime: OPERATIONAL_STALE_TIME,
    retry: false,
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

export function useSaveInquiryWorkspace(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (patch: InquiryWorkspacePatch) => saveInquiryWorkspace(id, patch),
    onSuccess: async (inquiry) => {
      client.setQueryData(['inquiry', id], inquiry)
      await client.invalidateQueries({ queryKey: ['inquiries'] })
      await client.invalidateQueries({ queryKey: ['inquiry-availability', id] })
      await client.invalidateQueries({ queryKey: ['inquiry-quote', id] })
    },
  })
}

export function useReplaceInquiryServices(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (
      items: Array<
        Pick<
          InquiryServiceLine,
          'serviceId' | 'requestedName' | 'quantity' | 'requestedDate' | 'requestedTime' | 'includedInRate' | 'guestComment' | 'status' | 'exclusionReason'
        >
      >,
    ) => replaceInquiryServices(id, items),
    onSuccess: async (inquiry) => {
      client.setQueryData(['inquiry', id], inquiry)
      await client.invalidateQueries({ queryKey: ['inquiry-quote', id] })
    },
  })
}

export function useConvertInquiry(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { acceptPriceChange?: boolean; status?: 'PENDING' | 'CONFIRMED'; promoCode?: string }) =>
      convertInquiry(id, input),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['inquiry', id] })
      await client.invalidateQueries({ queryKey: ['inquiries'] })
      await client.invalidateQueries({ queryKey: ['admin-bookings'] })
    },
  })
}
