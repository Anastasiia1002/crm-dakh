import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  cancelAdminBooking,
  checkInAdminBooking,
  checkOutAdminBooking,
  confirmAdminBooking,
  createAdminBooking,
  getAdminBooking,
  listAdminBookingGuests,
  listAdminBookings,
  noShowAdminBooking,
  quoteAdminBooking,
  releaseAdminReservation,
  updateAdminBooking,
} from '@/api/admin-bookings'
import { toAdminBookingListQuery } from '@/lib/admin-booking-view'
import { OPERATIONAL_STALE_TIME } from '@/lib/queryClient'
import type {
  AdminBookingCancelInput,
  AdminBookingCreateInput,
  AdminBookingListFilters,
  AdminBookingQuoteInput,
  AdminBookingUpdateInput,
} from '@/types'

export const adminBookingsQueryKey = ['admin-bookings'] as const
export const adminBookingQueryKey = (id: string) => ['admin-booking', id] as const
export const adminBookingGuestsQueryKey = ['admin-booking-guests'] as const

/** Real admin booking list — GET /api/admin/bookings */
export function useAdminBookings(filters: AdminBookingListFilters, options?: { enabled?: boolean }) {
  const query = toAdminBookingListQuery(filters)
  return useQuery({
    queryKey: [...adminBookingsQueryKey, query],
    queryFn: ({ signal }) => listAdminBookings(query, signal),
    enabled: options?.enabled ?? true,
    staleTime: OPERATIONAL_STALE_TIME,
    placeholderData: (previous) => previous,
  })
}

/** Real admin booking detail — GET /api/admin/bookings/:id */
export function useAdminBooking(id: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: adminBookingQueryKey(id),
    queryFn: ({ signal }) => getAdminBooking(id, signal),
    enabled: (options?.enabled ?? true) && Boolean(id),
    staleTime: OPERATIONAL_STALE_TIME,
  })
}

export function useAdminBookingGuests(search: string, options?: { enabled?: boolean }) {
  const trimmed = search.trim()
  return useQuery({
    queryKey: [...adminBookingGuestsQueryKey, trimmed],
    queryFn: ({ signal }) =>
      listAdminBookingGuests({ page: 1, limit: 20, search: trimmed || undefined }, signal),
    enabled: options?.enabled ?? true,
  })
}

export function useAdminBookingQuote(input: AdminBookingQuoteInput | null) {
  return useQuery({
    queryKey: ['admin-booking-quote', input],
    queryFn: ({ signal }) => quoteAdminBooking(input!, signal),
    enabled: Boolean(input),
    retry: false,
  })
}

export const adminBookingInvalidationKeys = [
  adminBookingsQueryKey,
  ['admin-booking'],
  adminBookingGuestsQueryKey,
  ['admin-calendar'],
  ['admin-calendar-bookings'],
  ['admin-stay-calendar'],
  ['admin-stay-range'],
  ['admin-stay-offers'],
  ['admin-booking-quote'],
  ['admin-guest'],
  ['admin-guest-bookings'],
  ['admin-dashboard-summary'],
  ['admin-analytics-summary'],
  ['admin-operations-board'],
] as const

export function invalidateAdminBookingQueries(queryClient: ReturnType<typeof useQueryClient>) {
  for (const queryKey of adminBookingInvalidationKeys) {
    void queryClient.invalidateQueries({ queryKey: [...queryKey] })
  }
}

function useInvalidateAdminMutations() {
  const queryClient = useQueryClient()
  return () => invalidateAdminBookingQueries(queryClient)
}

export function useCreateAdminBooking() {
  const invalidate = useInvalidateAdminMutations()
  return useMutation({
    mutationFn: (input: AdminBookingCreateInput) => createAdminBooking(input),
    onSuccess: invalidate,
  })
}

export function useUpdateAdminBooking(id: string) {
  const invalidate = useInvalidateAdminMutations()
  return useMutation({
    mutationFn: (input: AdminBookingUpdateInput) => updateAdminBooking(id, input),
    onSuccess: invalidate,
  })
}

export function useAdminBookingStatus(id: string) {
  const invalidate = useInvalidateAdminMutations()
  return useMutation({
    mutationFn: async (input: {
      action: 'confirm' | 'check-in' | 'check-out' | 'no-show' | 'cancel' | 'release'
      cancel?: AdminBookingCancelInput
    }) => {
      if (input.action === 'confirm') return confirmAdminBooking(id)
      if (input.action === 'check-in') return checkInAdminBooking(id)
      if (input.action === 'check-out') return checkOutAdminBooking(id)
      if (input.action === 'no-show') return noShowAdminBooking(id)
      if (input.action === 'release') return releaseAdminReservation(id)
      return cancelAdminBooking(id, input.cancel ?? {})
    },
    onSuccess: invalidate,
  })
}
