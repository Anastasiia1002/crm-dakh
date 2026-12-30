export type InquiryStatus = 'OPEN' | 'CLOSED'
export type InquirySource = 'INSTAGRAM'
export type GuestReadiness = 'EXPLORING' | 'AWAITING_GUEST' | 'READY_TO_BOOK' | 'NOT_INTERESTED'
export type InquiryProcessing = 'NEW' | 'IN_PROGRESS' | 'REQUIRES_REVIEW' | 'CONVERTED' | 'CLOSED'
export type InquiryServiceStatus = 'REQUESTED' | 'MATCHED' | 'EXCLUDED'

export type InquiryGuest = {
  name: string
  phone: string | null
  email: string | null
  externalRef: string | null
}

export type InquiryServiceLine = {
  id: string
  serviceId: string | null
  requestedName: string
  quantity: number
  requestedDate: string | null
  requestedTime: string | null
  quotedUnitPrice: string | null
  quotedTotalPrice: string | null
  chargeBasis: string | null
  includedInRate: boolean
  guestComment: string | null
  status: InquiryServiceStatus
  exclusionReason: string | null
}

export type InquiryEvent = {
  id: string
  kind: string
  actorAdminId: string | null
  changedFields: string[]
  detail: string | null
  createdAt: string
}

export type Inquiry = {
  id: string
  status: InquiryStatus
  source: InquirySource
  externalId: string
  unitId: string | null
  unitName: string | null
  selectedRoomId: string | null
  selectedUnitName: string | null
  roomTypeId: string | null
  categoryName: string | null
  requestedCategoryName: string | null
  requestedAccommodationName: string | null
  checkin: string
  checkout: string
  adults: number
  children: number
  childAges: number[] | null
  guest: InquiryGuest
  comment: string | null
  staffNotes: string | null
  guestReadiness: GuestReadiness | null
  processing: InquiryProcessing
  requiresReview: boolean
  processingStartedAt: string | null
  quotedNightlyPrice: string | null
  quotedTotalPrice: string | null
  quotedAccommodationSubtotal: string | null
  quotedServicesSubtotal: string | null
  quotedDiscountAmount: string | null
  quotedPromoCode: string | null
  currency: string
  mealInclusion: string | null
  mealPreferences: string | null
  estimatedArrivalTime: string | null
  specialRequests: string | null
  earlyCheckInRequested: boolean | null
  lateCheckOutRequested: boolean | null
  requestedUnitAvailable: boolean | null
  bookingCreated: boolean
  bookingId: string | null
  sourceRevision: number
  originalSnapshot: string | null
  latestGuestSnapshot: string | null
  services: InquiryServiceLine[]
  events: InquiryEvent[]
  createdAt: string
  updatedAt: string
  guestUpdatedAt: string | null
}

export type InquiryPage = {
  items: Inquiry[]
  pagination: { page: number; pageSize: number; total: number; totalPages: number }
}

export type InquiryListQuery = {
  page: number
  limit: number
  status?: InquiryStatus
  source?: InquirySource
  guestReadiness?: GuestReadiness | 'UNKNOWN'
  checkinFrom?: string
  checkinTo?: string
  search?: string
  recentlyUpdated?: boolean
  requiresReview?: boolean
}

export type InquiryWorkspacePatch = {
  status?: InquiryStatus
  guestName?: string
  guestPhone?: string | null
  guestEmail?: string | null
  checkin?: string
  checkout?: string
  adults?: number
  children?: number
  childAges?: number[] | null
  unitId?: string | null
  selectedRoomId?: string | null
  roomTypeId?: string | null
  comment?: string | null
  staffNotes?: string | null
  mealPreferences?: string | null
  specialRequests?: string | null
  estimatedArrivalTime?: string | null
  quotedPromoCode?: string | null
  processingStarted?: boolean
  requiresReview?: boolean
  expectedUpdatedAt?: string
}

export type InquiryAvailability = {
  checkin: string
  checkout: string
  requestedUnitId: string | null
  selectedUnitId: string | null
  items: {
    id: string
    name: string
    roomTypeId: string
    maxGuests: number
    kind: string
    available: boolean
  }[]
}

export type InquiryQuote = {
  quotedTotalPrice: string | null
  currentTotal: string
  currency: string
  priceChanged: boolean
  quote: {
    checkIn: string
    checkOut: string
    guestCount: number
    currency: string
    rooms: { roomId: string; nights: { date: string; price: string; currency: string }[]; roomSubtotal: string }[]
    services: { serviceId: string; quantity: number; unitPrice: string; totalPrice: string }[]
    price: { roomSubtotal: string; servicesTotal: string; discountAmount: string; totalAmount: string; currency: string }
  }
}

const STATUSES = new Set<InquiryStatus>(['OPEN', 'CLOSED'])
const READINESS = new Set<GuestReadiness>(['EXPLORING', 'AWAITING_GUEST', 'READY_TO_BOOK', 'NOT_INTERESTED'])
const PROCESSING = new Set<InquiryProcessing>(['NEW', 'IN_PROGRESS', 'REQUIRES_REVIEW', 'CONVERTED', 'CLOSED'])
const SERVICE_STATUSES = new Set<InquiryServiceStatus>(['REQUESTED', 'MATCHED', 'EXCLUDED'])

export function inquiryListPath(query: InquiryListQuery) {
  const params = new URLSearchParams({ page: String(query.page), limit: String(query.limit) })
  if (query.status) params.set('status', query.status)
  if (query.source) params.set('source', query.source)
  if (query.guestReadiness) params.set('guestReadiness', query.guestReadiness)
  if (query.checkinFrom) params.set('checkinFrom', query.checkinFrom)
  if (query.checkinTo) params.set('checkinTo', query.checkinTo)
  if (query.search) params.set('search', query.search)
  if (query.recentlyUpdated) params.set('recentlyUpdated', 'true')
  if (query.requiresReview) params.set('requiresReview', 'true')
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
  const bookingId = nullableString(record.bookingId)
  const processing = processingOf(record.processing, status, bookingId, record.requiresReview === true, nullableString(record.processingStartedAt))
  return {
    id,
    status,
    source,
    externalId,
    unitId: nullableString(record.unitId),
    unitName: nullableString(record.unitName),
    selectedRoomId: nullableString(record.selectedRoomId),
    selectedUnitName: nullableString(record.selectedUnitName),
    roomTypeId: nullableString(record.roomTypeId),
    categoryName: nullableString(record.categoryName),
    requestedCategoryName: nullableString(record.requestedCategoryName),
    requestedAccommodationName: nullableString(record.requestedAccommodationName),
    checkin,
    checkout,
    adults,
    children,
    childAges: childAgesOf(record.childAges),
    guest: {
      name,
      phone: nullableString(guest.phone),
      email: nullableString(guest.email),
      externalRef: nullableString(guest.externalRef),
    },
    comment: nullableString(record.comment),
    staffNotes: nullableString(record.staffNotes),
    guestReadiness: readinessOf(record.guestReadiness),
    processing,
    requiresReview: record.requiresReview === true,
    processingStartedAt: nullableString(record.processingStartedAt),
    quotedNightlyPrice: nullableString(record.quotedNightlyPrice),
    quotedTotalPrice: nullableString(record.quotedTotalPrice),
    quotedAccommodationSubtotal: nullableString(record.quotedAccommodationSubtotal),
    quotedServicesSubtotal: nullableString(record.quotedServicesSubtotal),
    quotedDiscountAmount: nullableString(record.quotedDiscountAmount),
    quotedPromoCode: nullableString(record.quotedPromoCode),
    currency: typeof record.currency === 'string' && record.currency.length > 0 ? record.currency : 'UAH',
    mealInclusion: nullableString(record.mealInclusion),
    mealPreferences: nullableString(record.mealPreferences),
    estimatedArrivalTime: nullableString(record.estimatedArrivalTime),
    specialRequests: nullableString(record.specialRequests),
    earlyCheckInRequested: booleanOrNull(record.earlyCheckInRequested),
    lateCheckOutRequested: booleanOrNull(record.lateCheckOutRequested),
    requestedUnitAvailable: availabilityFlag(record.requestedUnitAvailable),
    bookingCreated: record.bookingCreated,
    bookingId,
    sourceRevision: numberOf(record.sourceRevision) ?? 1,
    originalSnapshot: nullableString(record.originalSnapshot),
    latestGuestSnapshot: nullableString(record.latestGuestSnapshot),
    services: Array.isArray(record.services) ? record.services.map(parseService) : [],
    events: Array.isArray(record.events) ? record.events.map(parseEvent) : [],
    createdAt,
    updatedAt: stringOf(record.updatedAt) ?? createdAt,
    guestUpdatedAt: nullableString(record.guestUpdatedAt),
  }
}

export function parseInquiryAvailability(body: unknown): InquiryAvailability {
  const record = objectOf(body)
  const items = Array.isArray(record.items) ? record.items.map(parseAvailabilityItem) : null
  const checkin = stringOf(record.checkin)
  const checkout = stringOf(record.checkout)
  if (!items || !checkin || !checkout) throw new Error('Відповідь наявності неповна')
  return {
    checkin,
    checkout,
    requestedUnitId: nullableString(record.requestedUnitId),
    selectedUnitId: nullableString(record.selectedUnitId),
    items,
  }
}

export function parseInquiryQuote(body: unknown): InquiryQuote {
  const record = objectOf(body)
  const quote = objectOf(record.quote)
  const price = objectOf(quote.price)
  const currentTotal = stringOf(record.currentTotal) ?? stringOf(price.totalAmount)
  if (!currentTotal) throw new Error('Відповідь розрахунку неповна')
  return {
    quotedTotalPrice: nullableString(record.quotedTotalPrice),
    currentTotal,
    currency: typeof record.currency === 'string' ? record.currency : 'UAH',
    priceChanged: record.priceChanged === true,
    quote: {
      checkIn: stringOf(quote.checkIn) ?? '',
      checkOut: stringOf(quote.checkOut) ?? '',
      guestCount: numberOf(quote.guestCount) ?? 0,
      currency: typeof quote.currency === 'string' ? quote.currency : 'UAH',
      rooms: Array.isArray(quote.rooms)
        ? quote.rooms.map((room) => {
            const item = objectOf(room)
            return {
              roomId: stringOf(item.roomId) ?? '',
              roomSubtotal: stringOf(item.roomSubtotal) ?? '0.00',
              nights: Array.isArray(item.nights)
                ? item.nights.map((night) => {
                    const row = objectOf(night)
                    return {
                      date: stringOf(row.date) ?? '',
                      price: stringOf(row.price) ?? '0.00',
                      currency: typeof row.currency === 'string' ? row.currency : 'UAH',
                    }
                  })
                : [],
            }
          })
        : [],
      services: Array.isArray(quote.services)
        ? quote.services.map((service) => {
            const item = objectOf(service)
            return {
              serviceId: stringOf(item.serviceId) ?? '',
              quantity: numberOf(item.quantity) ?? 1,
              unitPrice: stringOf(item.unitPrice) ?? '0.00',
              totalPrice: stringOf(item.totalPrice) ?? '0.00',
            }
          })
        : [],
      price: {
        roomSubtotal: stringOf(price.roomSubtotal) ?? '0.00',
        servicesTotal: stringOf(price.servicesTotal) ?? '0.00',
        discountAmount: stringOf(price.discountAmount) ?? '0.00',
        totalAmount: stringOf(price.totalAmount) ?? currentTotal,
        currency: typeof price.currency === 'string' ? price.currency : 'UAH',
      },
    },
  }
}

export function availabilityNote(value: boolean | null) {
  if (value === true) return 'На момент запиту номер був вільний'
  if (value === false) return 'На момент запиту номер був зайнятий'
  return 'Номер не обрано'
}

export function stayNights(checkin: string, checkout: string) {
  const start = Date.parse(`${checkin}T00:00:00Z`)
  const end = Date.parse(`${checkout}T00:00:00Z`)
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0
  return Math.round((end - start) / 86_400_000)
}

export function assignedUnitId(inquiry: Inquiry) {
  return inquiry.selectedRoomId ?? inquiry.unitId
}

export function assignedUnitName(inquiry: Inquiry) {
  return inquiry.selectedUnitName ?? inquiry.unitName
}

function parseService(value: unknown): InquiryServiceLine {
  const record = objectOf(value)
  const status = record.status
  if (status !== 'REQUESTED' && status !== 'MATCHED' && status !== 'EXCLUDED') {
    throw new Error('Невідомий статус послуги запиту')
  }
  if (!SERVICE_STATUSES.has(status)) throw new Error('Невідомий статус послуги запиту')
  return {
    id: stringOf(record.id) ?? '',
    serviceId: nullableString(record.serviceId),
    requestedName: stringOf(record.requestedName) ?? 'Послуга',
    quantity: numberOf(record.quantity) ?? 1,
    requestedDate: nullableString(record.requestedDate),
    requestedTime: nullableString(record.requestedTime),
    quotedUnitPrice: nullableString(record.quotedUnitPrice),
    quotedTotalPrice: nullableString(record.quotedTotalPrice),
    chargeBasis: nullableString(record.chargeBasis),
    includedInRate: record.includedInRate === true,
    guestComment: nullableString(record.guestComment),
    status,
    exclusionReason: nullableString(record.exclusionReason),
  }
}

function parseEvent(value: unknown): InquiryEvent {
  const record = objectOf(value)
  return {
    id: stringOf(record.id) ?? '',
    kind: stringOf(record.kind) ?? 'inquiry.updated',
    actorAdminId: nullableString(record.actorAdminId),
    changedFields: Array.isArray(record.changedFields) ? record.changedFields.filter((item): item is string => typeof item === 'string') : [],
    detail: nullableString(record.detail),
    createdAt: stringOf(record.createdAt) ?? '',
  }
}

function parseAvailabilityItem(value: unknown) {
  const record = objectOf(value)
  const id = stringOf(record.id)
  const name = stringOf(record.name)
  const roomTypeId = stringOf(record.roomTypeId)
  const maxGuests = numberOf(record.maxGuests)
  if (!id || !name || !roomTypeId || maxGuests === null || typeof record.available !== 'boolean') {
    throw new Error('Відповідь наявності неповна')
  }
  return {
    id,
    name,
    roomTypeId,
    maxGuests,
    kind: typeof record.kind === 'string' ? record.kind : 'ROOM',
    available: record.available,
  }
}

function processingOf(
  value: unknown,
  status: InquiryStatus,
  bookingId: string | null,
  requiresReview: boolean,
  processingStartedAt: string | null,
): InquiryProcessing {
  if (typeof value === 'string' && PROCESSING.has(value as InquiryProcessing)) return value as InquiryProcessing
  if (bookingId) return 'CONVERTED'
  if (status === 'CLOSED') return 'CLOSED'
  if (requiresReview) return 'REQUIRES_REVIEW'
  if (processingStartedAt) return 'IN_PROGRESS'
  return 'NEW'
}

function readinessOf(value: unknown): GuestReadiness | null {
  if (value == null) return null
  if (typeof value === 'string' && READINESS.has(value as GuestReadiness)) return value as GuestReadiness
  return null
}

function childAgesOf(value: unknown): number[] | null {
  if (value == null) return null
  if (!Array.isArray(value) || value.some((age) => typeof age !== 'number')) return null
  return value as number[]
}

function availabilityFlag(value: unknown): boolean | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'boolean') return value
  throw new Error('Відповідь запиту неповна')
}

function booleanOrNull(value: unknown): boolean | null {
  if (value === null || value === undefined) return null
  return typeof value === 'boolean' ? value : null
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
