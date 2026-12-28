import { useQuery } from '@tanstack/react-query'
import { listAdminBookings } from '@/api/admin-bookings'
import { getAdminCalendar } from '@/api/availability'
import { ApiError } from '@/lib/api-error'
import { addCalendarDays } from '@/lib/dates'
import { OPERATIONAL_STALE_TIME } from '@/lib/queryClient'
import {
  OPERATION_PAGE_LIMIT,
  movementWindow,
  operationPageDecision,
  timestampWindow,
  toOperationBooking,
  uniqueOperationBookings,
  type OperationBooking,
} from '@/lib/operations-board'
import type { AdminBookingListQuery } from '@/types'

export type OperationList = {
  items: OperationBooking[]
  complete: boolean
  total: number
  hotelLocal: boolean
}

async function listOperationBookings(query: AdminBookingListQuery, signal: AbortSignal): Promise<OperationList> {
  const first = await listAdminBookings({ ...query, page: 1, limit: OPERATION_PAGE_LIMIT }, signal)
  const items: OperationBooking[] = first.items.map(toOperationBooking)
  const total = first.pagination.total
  const totalPages = first.pagination.totalPages
  if (operationPageDecision(1, totalPages, first.items.length) === 'done') {
    return { items: uniqueOperationBookings(items), complete: true, total, hotelLocal: true }
  }
  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) =>
      listAdminBookings({ ...query, page: index + 2, limit: OPERATION_PAGE_LIMIT }, signal),
    ),
  )
  for (const result of rest) {
    items.push(...result.items.map(toOperationBooking))
  }
  return { items: uniqueOperationBookings(items), complete: true, total, hotelLocal: true }
}

async function listCreatedOnHotelDate(date: string, signal: AbortSignal): Promise<OperationList> {
  try {
    return await listOperationBookings(
      { createdLocalFrom: date, createdLocalTo: addCalendarDays(date, 1) },
      signal,
    )
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 400) throw error
    const stamps = timestampWindow(date)
    const fallback = await listOperationBookings({ createdFrom: stamps.from, createdTo: stamps.to }, signal)
    return { ...fallback, hotelLocal: false }
  }
}

export function useOperationsBoard(date: string) {
  const stay = movementWindow(date)
  const movements = useQuery({
    queryKey: ['admin-operations-board', 'movements', stay.checkIn, stay.checkOut],
    queryFn: ({ signal }) => listOperationBookings({ checkIn: stay.checkIn, checkOut: stay.checkOut }, signal),
    retry: false,
    staleTime: OPERATIONAL_STALE_TIME,
    placeholderData: (previous) => previous,
  })
  const created = useQuery({
    queryKey: ['admin-operations-board', 'created', date],
    queryFn: ({ signal }) => listCreatedOnHotelDate(date, signal),
    retry: false,
    staleTime: OPERATIONAL_STALE_TIME,
    placeholderData: (previous) => previous,
  })
  const cancelled = useQuery({
    queryKey: ['admin-operations-board', 'cancelled', date],
    queryFn: ({ signal }) =>
      listOperationBookings(
        { cancelledFrom: date, cancelledTo: addCalendarDays(date, 1), status: 'CANCELLED' },
        signal,
      ),
    retry: false,
    staleTime: OPERATIONAL_STALE_TIME,
    placeholderData: (previous) => previous,
  })
  const calendar = useQuery({
    queryKey: ['admin-operations-board', 'calendar', date],
    queryFn: ({ signal }) => getAdminCalendar({ from: date, to: stay.checkOut, active: true }, signal),
    retry: false,
    staleTime: OPERATIONAL_STALE_TIME,
    placeholderData: (previous) => previous,
  })
  return { movements, created, cancelled, calendar }
}
