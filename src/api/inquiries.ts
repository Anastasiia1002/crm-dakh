import { apiRequest } from '@/lib/api-client'
import {
  inquiryListPath,
  inquiryPath,
  parseInquiry,
  parseInquiryAvailability,
  parseInquiryPage,
  parseInquiryQuote,
  type Inquiry,
  type InquiryAvailability,
  type InquiryListQuery,
  type InquiryPage,
  type InquiryQuote,
  type InquiryServiceLine,
  type InquiryStatus,
  type InquiryWorkspacePatch,
} from '@/lib/inquiries'

export async function listInquiries(query: InquiryListQuery, signal?: AbortSignal): Promise<InquiryPage> {
  const body = await apiRequest<unknown>(inquiryListPath(query), { signal })
  return parseInquiryPage(body)
}

export async function getInquiry(id: string, signal?: AbortSignal): Promise<Inquiry> {
  const body = await apiRequest<unknown>(inquiryPath(id), { signal })
  return parseInquiry(body)
}

/** Resolve the original inquiry from Inquiry.bookingId. Booking detail does not store inquiry fields. */
export async function findInquiryByBookingId(bookingId: string, signal?: AbortSignal): Promise<Inquiry | null> {
  let page = 1
  for (;;) {
    const result = await listInquiries({ page, limit: 100 }, signal)
    const match = result.items.find((item) => item.bookingId === bookingId)
    if (match) return match
    if (page >= result.pagination.totalPages || result.items.length === 0) return null
    page += 1
  }
}

export async function createInquiryReservation(id: string): Promise<{ id: string }> {
  const body = await apiRequest<unknown>(`${inquiryPath(id)}/reservation`, { method: 'POST' })
  const record = body && typeof body === 'object' ? (body as { id?: unknown }) : {}
  if (typeof record.id !== 'string' || record.id.length === 0) {
    throw new Error('Відповідь бронювання неповна')
  }
  return { id: record.id }
}

export async function updateInquiryStatus(id: string, status: InquiryStatus): Promise<Inquiry> {
  const body = await apiRequest<unknown>(inquiryPath(id), { method: 'PATCH', body: { status } })
  return parseInquiry(body)
}

export async function saveInquiryWorkspace(id: string, patch: InquiryWorkspacePatch): Promise<Inquiry> {
  const body = await apiRequest<unknown>(inquiryPath(id), { method: 'PATCH', body: patch })
  return parseInquiry(body)
}

export async function replaceInquiryServices(
  id: string,
  items: Array<Pick<InquiryServiceLine, 'serviceId' | 'requestedName' | 'quantity' | 'requestedDate' | 'requestedTime' | 'includedInRate' | 'guestComment' | 'status' | 'exclusionReason'>>,
): Promise<Inquiry> {
  const body = await apiRequest<unknown>(`${inquiryPath(id)}/services`, { method: 'PUT', body: { items } })
  return parseInquiry(body)
}

export async function getInquiryAvailability(id: string, signal?: AbortSignal): Promise<InquiryAvailability> {
  const body = await apiRequest<unknown>(`${inquiryPath(id)}/availability`, { signal })
  return parseInquiryAvailability(body)
}

export async function quoteInquiry(id: string, signal?: AbortSignal): Promise<InquiryQuote> {
  const body = await apiRequest<unknown>(`${inquiryPath(id)}/quote`, { method: 'POST', signal })
  return parseInquiryQuote(body)
}

export async function convertInquiry(
  id: string,
  input: { acceptPriceChange?: boolean; status?: 'PENDING' | 'CONFIRMED'; promoCode?: string },
): Promise<{ id: string }> {
  const body = await apiRequest<unknown>(`${inquiryPath(id)}/convert`, { method: 'POST', body: input })
  const record = body && typeof body === 'object' ? (body as { id?: unknown }) : {}
  if (typeof record.id !== 'string' || record.id.length === 0) {
    throw new Error('Відповідь бронювання неповна')
  }
  return { id: record.id }
}
