export type InquiryStatus = 'OPEN' | 'CLOSED'
export type InquirySource = 'INSTAGRAM'

export type InquiryGuest = {
  name: string
  phone: string | null
  email: string | null
}

export type Inquiry = {
  id: string
  status: InquiryStatus
  source: InquirySource
  externalId: string
  unitId: string | null
  unitName: string | null
  checkin: string
  checkout: string
  adults: number
  children: number
  guest: InquiryGuest
  comment: string | null
  requestedUnitAvailable: boolean | null
  bookingCreated: boolean
  bookingId: string | null
  createdAt: string
}

export type InquiryPage = {
  items: Inquiry[]
  pagination: { page: number; pageSize: number; total: number; totalPages: number }
}

const STATUSES = new Set<InquiryStatus>(['OPEN', 'CLOSED'])

export function inquiryListPath(query: { page: number; limit: number; status?: InquiryStatus }) {
  const params = new URLSearchParams({ page: String(query.page), limit: String(query.limit) })
  if (query.status) params.set('status', query.status)
  return `/api/admin/inquiries?${params.toString()}`
}

export function inquiryPath(id: string) {
  return `/api/admin/inquiries/${id}`
}

export function parseInquiryPage(body: unknown): InquiryPage {
  const record = objectOf(body)
  const pagination = objectOf(record.pagination)
  const items = Array.isArray(record.items) ? record.items.map(parseInquiry) : null
  const page = numberOf(pagination.page)
  const pageSize = numberOf(pagination.pageSize)
  const total = numberOf(pagination.total)
  const totalPages = numberOf(pagination.totalPages)
  if (!items || page === null || pageSize === null || total === null || totalPages === null) {
    throw new Error('Відповідь списку запитів неповна')
  }
  return { items, pagination: { page, pageSize, total, totalPages } }
}

export function parseInquiry(body: unknown): Inquiry {
  const record = objectOf(body)
  const guest = objectOf(record.guest)
  const status = record.status
  const source = record.source
  if (typeof record.bookingCreated !== 'boolean') {
    throw new Error('Відповідь запиту неповна')
  }
  if (source !== 'INSTAGRAM' || (status !== 'OPEN' && status !== 'CLOSED') || !STATUSES.has(status)) {
    throw new Error('Невідоме джерело або статус запиту')
  }
  const id = stringOf(record.id)
  const externalId = stringOf(record.externalId)
  const checkin = stringOf(record.checkin)
  const checkout = stringOf(record.checkout)
  const name = stringOf(guest.name)
  const createdAt = stringOf(record.createdAt)
  const adults = numberOf(record.adults)
  const children = numberOf(record.children)
  if (!id || !externalId || !checkin || !checkout || !name || !createdAt || adults === null || children === null) {
    throw new Error('Відповідь запиту неповна')
  }
  return {
    id,
    status,
    source,
    externalId,
    unitId: nullableString(record.unitId),
    unitName: nullableString(record.unitName),
    checkin,
    checkout,
    adults,
    children,
    guest: {
      name,
      phone: nullableString(guest.phone),
      email: nullableString(guest.email),
    },
    comment: nullableString(record.comment),
    requestedUnitAvailable: availabilityFlag(record.requestedUnitAvailable),
    bookingCreated: record.bookingCreated,
    bookingId: nullableString(record.bookingId),
    createdAt,
  }
}

export function availabilityNote(value: boolean | null) {
  if (value === true) return 'На момент запиту номер був вільний'
  if (value === false) return 'На момент запиту номер був зайнятий'
  return 'Номер не обрано'
}

function availabilityFlag(value: unknown): boolean | null {
  if (value === null) return null
  if (typeof value === 'boolean') return value
  throw new Error('Відповідь запиту неповна')
}

function objectOf(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Очікувався обʼєкт запиту')
  }
  return value as Record<string, unknown>
}

function stringOf(value: unknown) {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function nullableString(value: unknown) {
  if (value === null || value === undefined) return null
  return typeof value === 'string' ? value : null
}

function numberOf(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}
