import { apiRequest } from '@/lib/api-client'
import { inquiryListPath, inquiryPath, parseInquiry, parseInquiryPage, type Inquiry, type InquiryPage, type InquiryStatus } from '@/lib/inquiries'

export async function listInquiries(
  query: { page: number; limit: number; status?: InquiryStatus },
  signal?: AbortSignal,
): Promise<InquiryPage> {
  const body = await apiRequest<unknown>(inquiryListPath(query), { signal })
  return parseInquiryPage(body)
}

export async function getInquiry(id: string, signal?: AbortSignal): Promise<Inquiry> {
  const body = await apiRequest<unknown>(inquiryPath(id), { signal })
  return parseInquiry(body)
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
