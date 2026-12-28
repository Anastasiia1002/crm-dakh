import { apiRequest } from '@/lib/api-client'
import type { AdminCalendarQuery, AdminCalendarView } from '@/types'

function querySuffix(params: Record<string, string | number | boolean | undefined>) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue
    search.set(key, String(value))
  }
  const suffix = search.toString()
  return suffix ? `?${suffix}` : ''
}

/** Admin availability calendar (backend). Window is half-open [from, to). */
export async function getAdminCalendar(
  query: AdminCalendarQuery,
  signal?: AbortSignal,
): Promise<AdminCalendarView> {
  return apiRequest(
    `/api/admin/availability/calendar${querySuffix({
      from: query.from,
      to: query.to,
      roomTypeId: query.roomTypeId,
      active: query.active,
    })}`,
    { signal },
  )
}
