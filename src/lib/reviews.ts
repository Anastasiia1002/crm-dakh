export const REVIEW_ANALYTICS_CAP = 5000
export const REVIEW_SEARCH_MAX_LENGTH = 80
export const INVITATION_MAX_PAGE_SIZE = 100
export const HISTORICAL_IMPORT_MAX_BYTES = 1_000_000
export const HISTORICAL_IMPORT_MAX_ROWS = 500

export const HOTEL_CRITERIA = [
  'BOOKING_PROCESS',
  'COMMUNICATION',
  'LOCATION',
  'COMFORT',
  'VALUE_FOR_MONEY',
  'CLEANLINESS',
] as const

export const CRITERION_LABELS: Record<string, string> = {
  BOOKING_PROCESS: 'Процес бронювання',
  COMMUNICATION: 'Комунікація',
  LOCATION: 'Розташування',
  COMFORT: 'Рівень комфорту',
  VALUE_FOR_MONEY: 'Співвідношення ціна/якість',
  CLEANLINESS: 'Чистота',
  SERVICE: 'Сервіс',
  FOOD_QUALITY: 'Якість страв',
}

export const REVIEW_TYPE_LABELS = {
  HOTEL: 'Готель',
  RESTAURANT: 'Ресторан',
} as const

export const ORIGIN_LABELS = {
  DAKH_FORM: 'Форма DAKH',
  CHOICE_API: 'Choice',
  HISTORICAL_IMPORT: 'Історичний імпорт',
  MANUAL: 'Вручну',
} as const

export const TRANSACTION_SOURCE_LABELS = {
  HOTEL_BOOKING: 'Бронювання готелю',
  RESTAURANT_ORDER: 'Замовлення ресторану',
  RESTAURANT_RESERVATION: 'Резерв ресторану',
  NONE: 'Без операції',
} as const

export const CUSTOMER_ORIGIN_LABELS = {
  DAKH: 'DAKH',
  CHOICE: 'Choice',
  BOOKMENOW: 'BookMeNow',
  CSV: 'Файл',
  MANUAL: 'Вручну',
  UNKNOWN: 'Невідомо',
} as const

export const PUBLICATION_LABELS = {
  PENDING: 'Очікує',
  PUBLISHED: 'Опубліковано',
  HIDDEN: 'Приховано',
  REJECTED: 'Відхилено',
} as const

export const INVITATION_STATUS_LABELS = {
  SCHEDULED: 'Заплановано',
  SENDING: 'Надсилається',
  SENT: 'Прийнято до відправки',
  COMPLETED: 'Відгук отримано',
  EXPIRED: 'Термін минув',
  REVOKED: 'Відкликано',
  FAILED: 'Помилка доставки',
  SKIPPED: 'Пропущено',
  CANCELLED: 'Скасовано',
  AMBIGUOUS: 'Доставку не підтверджено',
} as const

export const SCHEDULING_ORIGIN_LABELS = {
  AUTOMATIC: 'Автоматичне',
  MANUAL: 'Ручне',
  UNKNOWN: 'Походження невідоме',
} as const

export const CHANNEL_LABELS: Record<string, string> = {
  EMAIL: 'Електронна пошта',
}

export const INVITATION_REASON_LABELS: Record<string, string> = {
  NO_GUEST: 'Немає гостя',
  ALREADY_SCHEDULED: 'Уже заплановано',
  HOTEL_INVITES_DISABLED: 'Автоматичні запрошення готелю вимкнено',
  BEFORE_ACTIVATION: 'Виїзд раніше межі активації',
  ACTIVATION_BOUNDARY_UNSET: 'Межу активації не задано',
  ACTIVATION_TIMESTAMP_INVALID: 'Некоректна межа активації',
  NOT_CHECKED_OUT: 'Виїзд ще не зафіксовано',
  MISSING_EMAIL: 'Немає адреси для листа',
  REVIEW_EXISTS: 'Відгук уже є',
  RESTAURANT_INVITES_DISABLED: 'Запрошення ресторану недоступні',
  HISTORICAL_IMPORT: 'Історичне замовлення',
  NOT_COMPLETED: 'Замовлення ще не завершено',
  COOLDOWN: 'Ще діє пауза між запрошеннями',
}

export const IMPORT_ISSUE_LABELS: Record<string, string> = {
  REVIEW_TYPE_REQUIRED: 'Потрібен тип HOTEL або RESTAURANT',
  HOTEL_ORDER_LINK: 'Готельний рядок не може посилатися на замовлення ресторану',
  RESTAURANT_BOOKING_LINK: 'Ресторанний рядок не може посилатися на бронювання',
  DUPLICATE_EXTERNAL_ID: 'Повтор зовнішнього ідентифікатора',
  SCALE_REQUIRED: 'Потрібна шкала оцінки',
  INVALID_RATING: 'Оцінка критерію поза шкалою',
  INVALID_OVERALL: 'Загальна оцінка поза шкалою',
  FILE_TOO_LARGE: 'Файл більший за 1 МБ',
  EMPTY_FILE: 'Файл порожній',
  ROW_LIMIT: 'Понад 500 рядків',
  FORMULA_REJECTED: 'Формули у файлі відхилено',
  XLSX_SHEET_MISSING: 'У книзі немає першого аркуша',
}

export type ReviewType = keyof typeof REVIEW_TYPE_LABELS
export type ReviewOrigin = keyof typeof ORIGIN_LABELS
export type TransactionSource = keyof typeof TRANSACTION_SOURCE_LABELS
export type CustomerOrigin = keyof typeof CUSTOMER_ORIGIN_LABELS
export type PublicationStatus = keyof typeof PUBLICATION_LABELS
export type InvitationStatus = keyof typeof INVITATION_STATUS_LABELS

export type AnalyticsBucket = {
  scaleLabel: string
  count: number
  publishedCount: number
  averageOverall: string | null
  criteria: Record<string, { count: number; average: string | null }>
}

export type AnalyticsCoverage = {
  capped: boolean
  limit: number | null
  counted: number
  truncated: boolean
}

export type AnalyticsScaleSeries = {
  scaleMin: number
  scaleMax: number
  scaleLabel: string
  count: number
  distribution: Record<string, number>
  monthly: { month: string; count: number; averageOverall: string | null }[]
}

export type ReviewAnalytics = {
  hotel: AnalyticsBucket
  restaurantInternal: AnalyticsBucket
  restaurantChoice: AnalyticsBucket
  population?: 'ALL_PUBLICATION_STATUSES' | null
  coverage?: AnalyticsCoverage | null
  publicationStatus?: Record<string, number> | null
  origin?: Record<string, number> | null
  transactionSource?: Record<string, number> | null
  replies?: { withReply: number; withoutReply: number; denominator: number } | null
  scales?: {
    hotel: AnalyticsScaleSeries
    restaurantInternal: AnalyticsScaleSeries
    restaurantChoice: AnalyticsScaleSeries
  } | null
}

export type ReviewTransaction = {
  kind: 'HOTEL_BOOKING' | 'RESTAURANT_ORDER' | 'RESTAURANT_RESERVATION'
  id: string
  reference: string | null
  status: string | null
  startsAt: string | null
  endsAt: string | null
}

export type ReviewListItem = {
  id: string
  reviewType: ReviewType
  origin: ReviewOrigin
  transactionSource: TransactionSource
  customerOrigin: CustomerOrigin
  publicationStatus: PublicationStatus
  overallRating: string | null
  sourceOverallRating: string | null
  scaleMin: number
  scaleMax: number
  guestId: string | null
  guestDisplayName: string | null
  commentExcerpt: string | null
  bookingId: string | null
  restaurantOrderId: string | null
  restaurantReservationId: string | null
  transaction: ReviewTransaction | null
  hasAdministratorReply: boolean | null
  invitationChannel: string | null
  sourceCreatedAt: string | null
  createdAt: string | null
  publishedAt: string | null
  repliedAt: string | null
}

export type ReviewRating = {
  criterion: string
  value: number
  scaleMin: number
  scaleMax: number
}

export type ReviewDetail = ReviewListItem & {
  body: string | null
  replyText: string | null
  ratings: ReviewRating[]
}

export type ReviewListPage = {
  items: ReviewListItem[]
  pagination: { page: number; pageSize: number; total: number; totalPages: number }
  supportsSearch: boolean
}

export type ReviewListFilters = {
  reviewType?: ReviewType
  origin?: ReviewOrigin
  transactionSource?: TransactionSource
  publicationStatus?: PublicationStatus
  minRating?: number
  maxRating?: number
  from?: string
  to?: string
  guestId?: string
  search?: string
  page: number
  pageSize: number
}

export type InvitationItem = {
  id: string
  reviewType: ReviewType
  status: InvitationStatus
  scheduledFor: string
  scheduledForKyiv: string
  recipientPresent: boolean
  skipReason: string | null
  failureReason: string | null
  attemptCount: number
  bookingId: string | null
  restaurantOrderId: string | null
  schedulingOrigin: 'AUTOMATIC' | 'MANUAL' | null
  sentAt: string | null
  expiresAt: string | null
  completedAt: string | null
  guestId: string | null
  guestDisplayName: string | null
  channel: string | null
  reviewId: string | null
  transaction: { kind: 'HOTEL_BOOKING' | 'RESTAURANT_ORDER'; id: string; reference: string | null; status: string | null } | null
  enriched: boolean
}

export type InvitationPagination = {
  page: number
  pageSize: number
  total: number
  totalPages: number
  truncated: boolean
}

export type InvitationList = {
  items: InvitationItem[]
  pagination: InvitationPagination | null
  supportsSearch: boolean
}

export type InvitationFilters = {
  status?: InvitationStatus
  reviewType?: ReviewType
  schedulingOrigin?: 'AUTOMATIC' | 'MANUAL' | 'UNKNOWN'
  guestId?: string
  scheduledFrom?: string
  scheduledTo?: string
  search?: string
  page?: number
  pageSize?: number
}

export type InvitationCreateResult = {
  status: string
  reason?: string
}

export type HistoricalIssue = { index: number; code: string }

export type HistoricalRelationship = {
  index: number
  guest: 'NOT_ATTEMPTED'
  transaction:
    | { state: 'UNLINKED' }
    | { state: 'NOT_CHECKED' }
    | { state: 'LINKED'; kind: 'HOTEL_BOOKING' | 'RESTAURANT_ORDER'; id: string }
    | { state: 'NOT_FOUND'; kind: 'HOTEL_BOOKING' | 'RESTAURANT_ORDER'; id: string }
  existingReview: boolean | null
}

export type HistoricalPreview = {
  ready: number[]
  issues: HistoricalIssue[]
  relationships: HistoricalRelationship[] | null
}

export type HistoricalCommit = {
  created: number
  invitationsSent: number
  published: number
  relationships: HistoricalRelationship[] | null
}

export type GuestReviewItem = ReviewListItem & {
  body: string | null
  bodyKnown: boolean
  replyText: string | null
  replyKnown: boolean
  ratings: ReviewRating[]
}

export type GuestStay = { id: string; status: string; checkIn: string | null; checkOut: string | null }
export type GuestRestaurantOrder = { id: string; reference: string | null; status: string; completedAt: string | null }
export type GuestRestaurantReservation = { id: string; reference: string | null; status: string; scheduledAt: string | null }

export type GuestReviewHistory = {
  guestId: string | null
  guestDisplayName: string | null
  items: GuestReviewItem[]
  bookings: GuestStay[] | null
  restaurantOrders: GuestRestaurantOrder[] | null
  restaurantReservations: GuestRestaurantReservation[] | null
  invitationsVisible: boolean | null
  invitations: InvitationItem[] | null
}

export type HistoricalRow = {
  source: 'CHOICE' | 'BOOKMENOW' | 'CSV' | 'MANUAL'
  externalReviewId: string | null
  reviewType: 'HOTEL' | 'RESTAURANT' | null
  createdAt: string | null
  authorName: string | null
  scaleMin: number | null
  scaleMax: number | null
  ratings: { criterion: string; value: number }[]
  overall: number | null
  text: string | null
  originalPublicationStatus: string | null
  reply: string | null
  externalTransactionRef: string | null
  bookingId: string | null
  restaurantOrderId: string | null
}

export type ChoiceStatus = {
  provider: 'CHOICE'
  status: 'NOT_CONFIGURED' | 'PENDING_AUTHORIZATION' | 'CONNECTED' | 'ERROR'
  enabled: boolean
  syncEnabled: boolean
  deliveryEnabled: boolean
  restaurantInvitesEnabled: boolean
  establishmentId: string | null
  domain: string | null
  credentialSource: 'environment' | 'database' | 'none'
  lastErrorCode: string | null
  lastSyncAt: string | null
  webhookIngestion: string
}

export type ChoiceRun = {
  id: string
  resource: 'CUSTOMERS' | 'ORDERS' | 'FEEDBACK' | 'RESERVATIONS'
  trigger: 'MANUAL' | 'SCHEDULED' | 'RECOVERY'
  dryRun: boolean
  startedAt: string
  completedAt: string | null
  status: 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'INTERRUPTED' | 'SKIPPED'
  fetchedCount: number
  createdCount: number
  updatedCount: number
  skippedCount: number
  conflictCount: number
  failedCount: number
  errorSummary: string | null
}

const REVIEW_TYPES = new Set<string>(Object.keys(REVIEW_TYPE_LABELS))
const ORIGINS = new Set<string>(Object.keys(ORIGIN_LABELS))
const SOURCES = new Set<string>(Object.keys(TRANSACTION_SOURCE_LABELS))
const CUSTOMERS = new Set<string>(Object.keys(CUSTOMER_ORIGIN_LABELS))
const PUBLICATIONS = new Set<string>(Object.keys(PUBLICATION_LABELS))
const INVITATION_STATUSES = new Set<string>(Object.keys(INVITATION_STATUS_LABELS))

export function criterionLabel(criterion: string) {
  return CRITERION_LABELS[criterion] ?? criterion
}

export function reviewListSearch(filters: ReviewListFilters) {
  const params = new URLSearchParams()
  if (filters.reviewType) params.set('reviewType', filters.reviewType)
  if (filters.origin) params.set('origin', filters.origin)
  if (filters.transactionSource) params.set('transactionSource', filters.transactionSource)
  if (filters.publicationStatus) params.set('publicationStatus', filters.publicationStatus)
  if (filters.minRating !== undefined) params.set('minRating', String(filters.minRating))
  if (filters.maxRating !== undefined) params.set('maxRating', String(filters.maxRating))
  if (filters.from) params.set('from', filters.from)
  if (filters.to) params.set('to', filters.to)
  if (filters.guestId) params.set('guestId', filters.guestId)
  if (filters.search) params.set('search', filters.search)
  params.set('page', String(filters.page))
  params.set('pageSize', String(filters.pageSize))
  return params.toString()
}

export function reviewSearchParam(value: string | undefined): { search?: string; error?: string } {
  if (!value) return {}
  const collapsed = value.trim().replace(/\s+/g, ' ')
  if (!collapsed) return {}
  if (collapsed.length > REVIEW_SEARCH_MAX_LENGTH) {
    return { error: `Пошук має бути не довшим за ${REVIEW_SEARCH_MAX_LENGTH} символів.` }
  }
  return { search: collapsed }
}

export function invitationListSearch(filters: InvitationFilters, enriched: boolean) {
  const params = new URLSearchParams()
  if (filters.status) params.set('status', filters.status)
  if (!enriched) return params.toString()
  if (filters.reviewType) params.set('reviewType', filters.reviewType)
  if (filters.schedulingOrigin) params.set('schedulingOrigin', filters.schedulingOrigin)
  if (filters.guestId) params.set('guestId', filters.guestId)
  if (filters.scheduledFrom) params.set('scheduledFrom', filters.scheduledFrom)
  if (filters.scheduledTo) params.set('scheduledTo', filters.scheduledTo)
  if (filters.search) params.set('search', filters.search)
  const page = filters.page && filters.page > 0 ? filters.page : 1
  const pageSize = Math.min(INVITATION_MAX_PAGE_SIZE, Math.max(1, filters.pageSize ?? INVITATION_MAX_PAGE_SIZE))
  params.set('page', String(page))
  params.set('pageSize', String(pageSize))
  return params.toString()
}

export function utcDayInstant(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00.000Z` : undefined
}

const KYIV_DAY = /^\d{4}-\d{2}-\d{2}$/

function kyivCalendarDay(instant: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Kyiv',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant)
  const year = parts.find((part) => part.type === 'year')?.value
  const month = parts.find((part) => part.type === 'month')?.value
  const day = parts.find((part) => part.type === 'day')?.value
  if (!year || !month || !day) return null
  return `${year}-${month}-${day}`
}

/** UTC instant of 00:00 on a Europe/Kyiv calendar day. */
export function kyivDayStartInstant(day: string) {
  if (!KYIV_DAY.test(day)) return undefined
  const [year, month, date] = day.split('-').map(Number)
  let low = Date.UTC(year, month - 1, date) - 14 * 60 * 60 * 1000
  let high = Date.UTC(year, month - 1, date) + 14 * 60 * 60 * 1000
  while (low < high) {
    const mid = Math.floor((low + high) / 2)
    const local = kyivCalendarDay(new Date(mid))
    if (!local || local < day) low = mid + 1
    else high = mid
  }
  return kyivCalendarDay(new Date(low)) === day ? new Date(low).toISOString() : undefined
}

function nextCalendarDay(day: string) {
  const [year, month, date] = day.split('-').map(Number)
  const next = new Date(Date.UTC(year, month - 1, date + 1))
  return next.toISOString().slice(0, 10)
}

/** Inclusive Kyiv start day and exclusive Kyiv end day, as UTC instants for the invitation list. */
export function kyivScheduledRange(from: string, to: string) {
  const scheduledFrom = from ? kyivDayStartInstant(from) : undefined
  const scheduledTo = to ? kyivDayStartInstant(nextCalendarDay(to)) : undefined
  return { scheduledFrom, scheduledTo }
}

export function invitationStatusLabel(item: { status: InvitationStatus; reviewId?: string | null }) {
  if (item.status === 'COMPLETED' && !item.reviewId) return 'Завершено'
  return INVITATION_STATUS_LABELS[item.status]
}

export function invitationStayReference(item: {
  bookingId: string | null
  restaurantOrderId: string | null
  transaction: InvitationItem['transaction']
}) {
  if (item.transaction?.kind === 'RESTAURANT_ORDER' && item.transaction.reference) return item.transaction.reference
  if (item.bookingId) {
    const trimmed = item.bookingId.trim()
    return trimmed.length <= 8 ? trimmed : trimmed.slice(0, 8)
  }
  return null
}

export function invitationHistoryFiltersActive(filters: InvitationFilters) {
  return Boolean(filters.status || filters.reviewType || filters.scheduledFrom || filters.scheduledTo || filters.search)
}

export function invitationCanResend(item: { status: InvitationStatus; reviewId?: string | null; recipientPresent?: boolean; skipReason?: string | null; failureReason?: string | null }) {
  if (item.reviewId) return false
  if (item.status === 'FAILED' && item.failureReason === 'ACCEPTED_OR_UNKNOWN') return false
  if (item.status === 'SKIPPED' && (item.skipReason === 'MISSING_EMAIL' || item.skipReason === 'REVIEW_EXISTS' || item.skipReason === 'COOLDOWN' || item.recipientPresent === false)) {
    return false
  }
  return item.status === 'SENT' || item.status === 'FAILED' || item.status === 'EXPIRED' || item.status === 'SKIPPED'
}

export function invitationCanCancel(item: { status: InvitationStatus; reviewId?: string | null }) {
  if (item.reviewId || item.status === 'COMPLETED' || item.status === 'SENDING') return false
  return item.status !== 'CANCELLED' && item.status !== 'REVOKED'
}

export function invitationMatchesHistorySearch(
  item: {
    guestDisplayName: string | null
    bookingId: string | null
    restaurantOrderId: string | null
    transaction: InvitationItem['transaction']
  },
  search: string,
) {
  const needle = search.trim().replace(/\s+/g, ' ').toLocaleLowerCase('uk')
  if (!needle) return true
  const fields = [
    item.guestDisplayName,
    item.bookingId,
    invitationStayReference(item),
    item.restaurantOrderId,
    item.transaction?.reference ?? null,
  ]
  return fields.some((field) => field?.toLocaleLowerCase('uk').includes(needle) === true)
}

const GUEST_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function invitationGuestFilter(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return { guestId: undefined as string | undefined, error: undefined as string | undefined }
  if (!GUEST_UUID.test(trimmed)) return { guestId: undefined, error: 'Ідентифікатор гостя має бути UUID.' }
  return { guestId: trimmed, error: undefined }
}

export function manualInvitationBody(input: { bookingId: string; restaurantOrderId: string }) {
  const bookingId = input.bookingId.trim()
  const restaurantOrderId = input.restaurantOrderId.trim()
  if (bookingId && restaurantOrderId) {
    return { error: 'Вкажіть або бронювання, або замовлення ресторану.' }
  }
  if (!bookingId && !restaurantOrderId) {
    return { error: 'Вкажіть бронювання або замовлення ресторану.' }
  }
  if (bookingId) return { body: { bookingId } }
  return { body: { restaurantOrderId } }
}

export function groupHistoricalIssues(preview: HistoricalPreview) {
  return {
    accepted: preview.ready.length,
    duplicate: preview.issues.filter((issue) => issue.code === 'DUPLICATE_EXTERNAL_ID'),
    invalid: preview.issues.filter((issue) => issue.code !== 'DUPLICATE_EXTERNAL_ID'),
  }
}

export function analyticsIsEmpty(analytics: ReviewAnalytics) {
  return analytics.hotel.count + analytics.restaurantInternal.count + analytics.restaurantChoice.count === 0
}

export function parseReviewAnalytics(body: unknown): ReviewAnalytics | null {
  if (!isRecord(body)) return null
  const hotel = parseBucket(body.hotel)
  const restaurantInternal = parseBucket(body.restaurantInternal)
  const restaurantChoice = parseBucket(body.restaurantChoice)
  if (!hotel || !restaurantInternal || !restaurantChoice) return null
  return {
    hotel,
    restaurantInternal,
    restaurantChoice,
    population: body.population === 'ALL_PUBLICATION_STATUSES' ? 'ALL_PUBLICATION_STATUSES' : null,
    coverage: parseCoverage(body.coverage),
    publicationStatus: parseCountMap(body.publicationStatus),
    origin: parseCountMap(body.origin),
    transactionSource: parseCountMap(body.transactionSource),
    replies: parseReplies(body.replies),
    scales: parseScales(body.scales),
  }
}

export function parseReviewList(body: unknown): ReviewListPage | null {
  if (!isRecord(body) || !Array.isArray(body.items) || !isRecord(body.pagination)) return null
  const items: ReviewListItem[] = []
  let supportsSearch = false
  for (const item of body.items) {
    const parsed = parseReviewListItem(item)
    if (!parsed) return null
    if (isRecord(item) && reviewEnrichmentPresent(item)) supportsSearch = true
    items.push(parsed)
  }
  const pagination = body.pagination
  if (!isInt(pagination.page) || !isInt(pagination.pageSize) || !isInt(pagination.total) || !isInt(pagination.totalPages)) {
    return null
  }
  return {
    items,
    supportsSearch,
    pagination: {
      page: pagination.page,
      pageSize: pagination.pageSize,
      total: pagination.total,
      totalPages: pagination.totalPages,
    },
  }
}

export function parseReviewDetail(body: unknown): ReviewDetail | null {
  const item = parseReviewListItem(body)
  if (!item || !isRecord(body)) return null
  if (!(body.body === null || typeof body.body === 'string')) return null
  if (!(body.replyText === null || typeof body.replyText === 'string')) return null
  if (!Array.isArray(body.ratings)) return null
  const ratings: ReviewRating[] = []
  for (const rating of body.ratings) {
    if (!isRecord(rating) || typeof rating.criterion !== 'string') return null
    if (!isInt(rating.value) || !isInt(rating.scaleMin) || !isInt(rating.scaleMax)) return null
    ratings.push({
      criterion: rating.criterion,
      value: rating.value,
      scaleMin: rating.scaleMin,
      scaleMax: rating.scaleMax,
    })
  }
  return { ...item, body: body.body, replyText: body.replyText, ratings }
}

export function parseGuestReviews(body: unknown): GuestReviewHistory | null {
  if (!isRecord(body) || !Array.isArray(body.items)) return null
  const items: GuestReviewItem[] = []
  for (const item of body.items) {
    const parsed = parseGuestReviewItem(item)
    if (!parsed) return null
    items.push(parsed)
  }
  const invitationsVisible = typeof body.invitationsVisible === 'boolean' ? body.invitationsVisible : null
  let invitations: InvitationItem[] | null = null
  if (invitationsVisible !== false && 'invitations' in body && body.invitations != null) {
    const parsed = parseInvitationArray(body.invitations)
    if (!parsed) return null
    invitations = parsed
  } else if (invitationsVisible === true && body.invitations === null) {
    invitations = []
  }
  return {
    guestId: typeof body.guestId === 'string' ? body.guestId : null,
    guestDisplayName: typeof body.guestDisplayName === 'string' ? body.guestDisplayName : null,
    items,
    bookings: parseGuestStays(body.bookings),
    restaurantOrders: parseGuestOrders(body.restaurantOrders),
    restaurantReservations: parseGuestReservations(body.restaurantReservations),
    invitationsVisible,
    invitations,
  }
}

export function parseInvitations(body: unknown): InvitationList | null {
  if (!isRecord(body) || !Array.isArray(body.items)) return null
  const items = parseInvitationArray(body.items)
  if (!items) return null
  return { items, pagination: parseInvitationPagination(body.pagination), supportsSearch: body.supportsSearch === true }
}

export function parseInvitation(body: unknown): InvitationItem | null {
  if (!isRecord(body) || typeof body.id !== 'string') return null
  const reviewType = memberOf<ReviewType>(body.reviewType, REVIEW_TYPES)
  const status = memberOf<InvitationStatus>(body.status, INVITATION_STATUSES)
  if (!reviewType || !status) return null
  if (typeof body.scheduledFor !== 'string' || typeof body.scheduledForKyiv !== 'string') return null
  if (typeof body.recipientPresent !== 'boolean' || !isInt(body.attemptCount)) return null
  if (!(body.skipReason === null || typeof body.skipReason === 'string')) return null
  if (!(body.failureReason === null || typeof body.failureReason === 'string')) return null
  if (!(body.bookingId === null || typeof body.bookingId === 'string')) return null
  if (!(body.restaurantOrderId === null || typeof body.restaurantOrderId === 'string')) return null
  const schedulingOrigin = schedulingOriginOf(body.schedulingOrigin)
  if (schedulingOrigin === undefined) return null
  const enriched = invitationEnrichmentPresent(body)
  return {
    id: body.id,
    reviewType,
    status,
    scheduledFor: body.scheduledFor,
    scheduledForKyiv: body.scheduledForKyiv,
    recipientPresent: body.recipientPresent,
    skipReason: body.skipReason,
    failureReason: body.failureReason,
    attemptCount: body.attemptCount,
    bookingId: body.bookingId,
    restaurantOrderId: body.restaurantOrderId,
    schedulingOrigin,
    sentAt: optionalInstant(body, 'sentAt'),
    expiresAt: optionalInstant(body, 'expiresAt'),
    completedAt: optionalInstant(body, 'completedAt'),
    guestId: optionalText(body, 'guestId'),
    guestDisplayName: optionalText(body, 'guestDisplayName'),
    channel: optionalText(body, 'channel'),
    reviewId: optionalText(body, 'reviewId'),
    transaction: parseInvitationTransaction(body.transaction),
    enriched,
  }
}

function schedulingOriginOf(value: unknown): 'AUTOMATIC' | 'MANUAL' | null | undefined {
  if (value === undefined || value === null) return null
  if (value === 'AUTOMATIC' || value === 'MANUAL') return value
  return undefined
}

export function parseInvitationCreate(body: unknown): InvitationCreateResult | null {
  if (!isRecord(body) || typeof body.status !== 'string') return null
  if (body.reason !== undefined && typeof body.reason !== 'string') return null
  return { status: body.status, reason: typeof body.reason === 'string' ? body.reason : undefined }
}

export function parseHistoricalPreview(body: unknown): HistoricalPreview | null {
  if (!isRecord(body) || !Array.isArray(body.ready) || !Array.isArray(body.issues)) return null
  if (!body.ready.every((index) => isInt(index))) return null
  const issues: HistoricalIssue[] = []
  for (const issue of body.issues) {
    if (!isRecord(issue) || !isInt(issue.index) || typeof issue.code !== 'string') return null
    issues.push({ index: issue.index, code: issue.code })
  }
  const relationships = parseRelationships(body.relationships)
  if (relationships === undefined) return null
  return { ready: body.ready, issues, relationships }
}

export function parseHistoricalCommit(body: unknown): HistoricalCommit | null {
  if (!isRecord(body) || !isInt(body.created) || !isInt(body.invitationsSent) || !isInt(body.published)) return null
  const relationships = parseRelationships(body.relationships)
  if (relationships === undefined) return null
  return { created: body.created, invitationsSent: body.invitationsSent, published: body.published, relationships }
}

export function parseChoiceStatus(body: unknown): ChoiceStatus | null {
  if (!isRecord(body) || body.provider !== 'CHOICE') return null
  if (body.status !== 'NOT_CONFIGURED' && body.status !== 'PENDING_AUTHORIZATION' && body.status !== 'CONNECTED' && body.status !== 'ERROR') {
    return null
  }
  if (typeof body.enabled !== 'boolean' || typeof body.syncEnabled !== 'boolean' || typeof body.deliveryEnabled !== 'boolean') return null
  if (typeof body.restaurantInvitesEnabled !== 'boolean') return null
  if (body.credentialSource !== 'environment' && body.credentialSource !== 'database' && body.credentialSource !== 'none') return null
  if (typeof body.webhookIngestion !== 'string') return null
  return {
    provider: 'CHOICE',
    status: body.status,
    enabled: body.enabled,
    syncEnabled: body.syncEnabled,
    deliveryEnabled: body.deliveryEnabled,
    restaurantInvitesEnabled: body.restaurantInvitesEnabled,
    establishmentId: body.establishmentId === null || typeof body.establishmentId === 'string' ? body.establishmentId : null,
    domain: body.domain === null || typeof body.domain === 'string' ? body.domain : null,
    credentialSource: body.credentialSource,
    lastErrorCode: body.lastErrorCode === null || typeof body.lastErrorCode === 'string' ? body.lastErrorCode : null,
    lastSyncAt: body.lastSyncAt === null || typeof body.lastSyncAt === 'string' ? body.lastSyncAt : null,
    webhookIngestion: body.webhookIngestion,
  }
}

export function parseChoiceRuns(body: unknown): { items: ChoiceRun[] } | null {
  if (!isRecord(body) || !Array.isArray(body.items)) return null
  const items: ChoiceRun[] = []
  for (const item of body.items) {
    if (!isRecord(item) || typeof item.id !== 'string') return null
    if (item.resource !== 'CUSTOMERS' && item.resource !== 'ORDERS' && item.resource !== 'FEEDBACK' && item.resource !== 'RESERVATIONS') {
      return null
    }
    if (item.trigger !== 'MANUAL' && item.trigger !== 'SCHEDULED' && item.trigger !== 'RECOVERY') return null
    if (item.status !== 'RUNNING' && item.status !== 'SUCCEEDED' && item.status !== 'FAILED' && item.status !== 'INTERRUPTED' && item.status !== 'SKIPPED') {
      return null
    }
    if (typeof item.dryRun !== 'boolean' || typeof item.startedAt !== 'string') return null
    if (!(item.completedAt === null || typeof item.completedAt === 'string')) return null
    if (!(item.errorSummary === null || typeof item.errorSummary === 'string')) return null
    const counts = [item.fetchedCount, item.createdCount, item.updatedCount, item.skippedCount, item.conflictCount, item.failedCount]
    if (!counts.every((count) => isInt(count))) return null
    items.push({
      id: item.id,
      resource: item.resource,
      trigger: item.trigger,
      dryRun: item.dryRun,
      startedAt: item.startedAt,
      completedAt: item.completedAt,
      status: item.status,
      fetchedCount: item.fetchedCount,
      createdCount: item.createdCount,
      updatedCount: item.updatedCount,
      skippedCount: item.skippedCount,
      conflictCount: item.conflictCount,
      failedCount: item.failedCount,
      errorSummary: item.errorSummary,
    })
  }
  return { items }
}

function parseBucket(value: unknown): AnalyticsBucket | null {
  if (!isRecord(value) || typeof value.scaleLabel !== 'string' || !isInt(value.count) || !isInt(value.publishedCount)) return null
  if (!(value.averageOverall === null || typeof value.averageOverall === 'string')) return null
  if (!isRecord(value.criteria)) return null
  const criteria: AnalyticsBucket['criteria'] = {}
  for (const [criterion, entry] of Object.entries(value.criteria)) {
    if (!isRecord(entry) || !isInt(entry.count) || !(entry.average === null || typeof entry.average === 'string')) return null
    criteria[criterion] = { count: entry.count, average: entry.average }
  }
  return {
    scaleLabel: value.scaleLabel,
    count: value.count,
    publishedCount: value.publishedCount,
    averageOverall: value.averageOverall,
    criteria,
  }
}

function parseReviewListItem(value: unknown): ReviewListItem | null {
  if (!isRecord(value) || typeof value.id !== 'string') return null
  const reviewType = memberOf<ReviewType>(value.reviewType, REVIEW_TYPES)
  const origin = memberOf<ReviewOrigin>(value.origin, ORIGINS)
  const transactionSource = memberOf<TransactionSource>(value.transactionSource, SOURCES)
  const customerOrigin = memberOf<CustomerOrigin>(value.customerOrigin, CUSTOMERS)
  const publicationStatus = memberOf<PublicationStatus>(value.publicationStatus, PUBLICATIONS)
  if (!reviewType || !origin || !transactionSource || !customerOrigin || !publicationStatus) return null
  if (!isNumberText(value.overallRating) || !isNumberText(value.sourceOverallRating)) return null
  if (!isInt(value.scaleMin) || !isInt(value.scaleMax)) return null
  if (!isNullableString(value.guestId) || !isNullableString(value.bookingId) || !isNullableString(value.restaurantOrderId)) return null
  if (!isNullableString(value.sourceCreatedAt)) return null
  return {
    id: value.id,
    reviewType,
    origin,
    transactionSource,
    customerOrigin,
    publicationStatus,
    overallRating: value.overallRating,
    sourceOverallRating: value.sourceOverallRating,
    scaleMin: value.scaleMin,
    scaleMax: value.scaleMax,
    guestId: value.guestId,
    guestDisplayName: optionalText(value, 'guestDisplayName'),
    commentExcerpt: optionalText(value, 'commentExcerpt'),
    bookingId: value.bookingId,
    restaurantOrderId: value.restaurantOrderId,
    restaurantReservationId: optionalText(value, 'restaurantReservationId'),
    transaction: parseReviewTransaction(value.transaction),
    hasAdministratorReply: typeof value.hasAdministratorReply === 'boolean' ? value.hasAdministratorReply : null,
    invitationChannel: optionalText(value, 'invitationChannel'),
    sourceCreatedAt: value.sourceCreatedAt,
    createdAt: optionalInstant(value, 'createdAt'),
    publishedAt: optionalInstant(value, 'publishedAt'),
    repliedAt: optionalInstant(value, 'repliedAt'),
  }
}

function reviewEnrichmentPresent(value: Record<string, unknown>) {
  return 'guestDisplayName' in value || 'commentExcerpt' in value || 'hasAdministratorReply' in value || 'transaction' in value || 'invitationChannel' in value
}

function invitationEnrichmentPresent(value: Record<string, unknown>) {
  return 'sentAt' in value || 'guestDisplayName' in value || 'channel' in value || 'reviewId' in value || 'completedAt' in value
}

function optionalText(value: Record<string, unknown>, key: string) {
  const field = value[key]
  return typeof field === 'string' ? field : null
}

function optionalInstant(value: Record<string, unknown>, key: string) {
  const field = value[key]
  return typeof field === 'string' ? field : null
}

function parseReviewTransaction(value: unknown): ReviewTransaction | null {
  if (!isRecord(value) || typeof value.id !== 'string') return null
  if (value.kind !== 'HOTEL_BOOKING' && value.kind !== 'RESTAURANT_ORDER' && value.kind !== 'RESTAURANT_RESERVATION') return null
  if (!isNullableString(value.reference) || !isNullableString(value.status) || !isNullableString(value.startsAt) || !isNullableString(value.endsAt)) return null
  return {
    kind: value.kind,
    id: value.id,
    reference: value.reference,
    status: value.status,
    startsAt: value.startsAt,
    endsAt: value.endsAt,
  }
}

function parseInvitationTransaction(value: unknown): InvitationItem['transaction'] {
  if (!isRecord(value) || typeof value.id !== 'string') return null
  if (value.kind !== 'HOTEL_BOOKING' && value.kind !== 'RESTAURANT_ORDER') return null
  if (!isNullableString(value.reference) || !isNullableString(value.status)) return null
  return { kind: value.kind, id: value.id, reference: value.reference, status: value.status }
}

function parseInvitationArray(value: unknown): InvitationItem[] | null {
  if (!Array.isArray(value)) return null
  const items: InvitationItem[] = []
  for (const item of value) {
    const parsed = parseInvitation(item)
    if (!parsed) return null
    items.push(parsed)
  }
  return items
}

function parseInvitationPagination(value: unknown): InvitationPagination | null {
  if (!isRecord(value)) return null
  if (!isInt(value.page) || !isInt(value.pageSize) || !isInt(value.total) || !isInt(value.totalPages) || typeof value.truncated !== 'boolean') {
    return null
  }
  return { page: value.page, pageSize: value.pageSize, total: value.total, totalPages: value.totalPages, truncated: value.truncated }
}

function parseGuestReviewItem(value: unknown): GuestReviewItem | null {
  const item = parseReviewListItem(value)
  if (!item || !isRecord(value)) return null
  const ratings = parseRatings(value.ratings)
  return {
    ...item,
    body: typeof value.body === 'string' ? value.body : null,
    bodyKnown: 'body' in value,
    replyText: typeof value.replyText === 'string' ? value.replyText : null,
    replyKnown: 'replyText' in value,
    ratings: ratings ?? [],
  }
}

function parseRatings(value: unknown): ReviewRating[] | null {
  if (!Array.isArray(value)) return null
  const ratings: ReviewRating[] = []
  for (const rating of value) {
    if (!isRecord(rating) || typeof rating.criterion !== 'string') return null
    if (!isInt(rating.value) || !isInt(rating.scaleMin) || !isInt(rating.scaleMax)) return null
    ratings.push({ criterion: rating.criterion, value: rating.value, scaleMin: rating.scaleMin, scaleMax: rating.scaleMax })
  }
  return ratings
}

function parseGuestStays(value: unknown): GuestStay[] | null {
  if (!Array.isArray(value)) return null
  const rows: GuestStay[] = []
  for (const row of value) {
    if (!isRecord(row) || typeof row.id !== 'string' || typeof row.status !== 'string') return null
    if (!isNullableString(row.checkIn) || !isNullableString(row.checkOut)) return null
    rows.push({ id: row.id, status: row.status, checkIn: row.checkIn, checkOut: row.checkOut })
  }
  return rows
}

function parseGuestOrders(value: unknown): GuestRestaurantOrder[] | null {
  if (!Array.isArray(value)) return null
  const rows: GuestRestaurantOrder[] = []
  for (const row of value) {
    if (!isRecord(row) || typeof row.id !== 'string' || typeof row.status !== 'string') return null
    if (!isNullableString(row.reference) || !isNullableString(row.completedAt)) return null
    rows.push({ id: row.id, reference: row.reference, status: row.status, completedAt: row.completedAt })
  }
  return rows
}

function parseGuestReservations(value: unknown): GuestRestaurantReservation[] | null {
  if (!Array.isArray(value)) return null
  const rows: GuestRestaurantReservation[] = []
  for (const row of value) {
    if (!isRecord(row) || typeof row.id !== 'string' || typeof row.status !== 'string') return null
    if (!isNullableString(row.reference) || !isNullableString(row.scheduledAt)) return null
    rows.push({ id: row.id, reference: row.reference, status: row.status, scheduledAt: row.scheduledAt })
  }
  return rows
}

function parseCoverage(value: unknown): AnalyticsCoverage | null {
  if (!isRecord(value) || typeof value.capped !== 'boolean' || typeof value.truncated !== 'boolean' || !isInt(value.counted)) return null
  if (!(value.limit === null || isInt(value.limit))) return null
  return { capped: value.capped, limit: value.limit, counted: value.counted, truncated: value.truncated }
}

function parseCountMap(value: unknown): Record<string, number> | null {
  if (!isRecord(value)) return null
  const counts: Record<string, number> = {}
  for (const [key, count] of Object.entries(value)) {
    if (!isInt(count)) return null
    counts[key] = count
  }
  return counts
}

function parseReplies(value: unknown): ReviewAnalytics['replies'] {
  if (!isRecord(value) || !isInt(value.withReply) || !isInt(value.withoutReply) || !isInt(value.denominator)) return null
  return { withReply: value.withReply, withoutReply: value.withoutReply, denominator: value.denominator }
}

function parseScales(value: unknown): ReviewAnalytics['scales'] {
  if (!isRecord(value)) return null
  const hotel = parseScaleSeries(value.hotel)
  const restaurantInternal = parseScaleSeries(value.restaurantInternal)
  const restaurantChoice = parseScaleSeries(value.restaurantChoice)
  if (!hotel || !restaurantInternal || !restaurantChoice) return null
  return { hotel, restaurantInternal, restaurantChoice }
}

function parseScaleSeries(value: unknown): AnalyticsScaleSeries | null {
  if (!isRecord(value) || !isInt(value.scaleMin) || !isInt(value.scaleMax) || typeof value.scaleLabel !== 'string' || !isInt(value.count)) return null
  const distribution = parseCountMap(value.distribution)
  if (!distribution || !Array.isArray(value.monthly)) return null
  const monthly: AnalyticsScaleSeries['monthly'] = []
  for (const point of value.monthly) {
    if (!isRecord(point) || typeof point.month !== 'string' || !isInt(point.count)) return null
    if (!(point.averageOverall === null || typeof point.averageOverall === 'string')) return null
    monthly.push({ month: point.month, count: point.count, averageOverall: point.averageOverall })
  }
  return { scaleMin: value.scaleMin, scaleMax: value.scaleMax, scaleLabel: value.scaleLabel, count: value.count, distribution, monthly }
}

function parseRelationships(value: unknown): HistoricalRelationship[] | null | undefined {
  if (value === undefined) return null
  if (!Array.isArray(value)) return undefined
  const rows: HistoricalRelationship[] = []
  for (const row of value) {
    const parsed = parseRelationship(row)
    if (!parsed) return undefined
    rows.push(parsed)
  }
  return rows
}

function parseRelationship(value: unknown): HistoricalRelationship | null {
  if (!isRecord(value) || !isInt(value.index) || value.guest !== 'NOT_ATTEMPTED') return null
  if (!(value.existingReview === null || typeof value.existingReview === 'boolean')) return null
  const transaction = value.transaction
  if (!isRecord(transaction)) return null
  if (transaction.state === 'UNLINKED' || transaction.state === 'NOT_CHECKED') {
    return { index: value.index, guest: 'NOT_ATTEMPTED', transaction: { state: transaction.state }, existingReview: value.existingReview }
  }
  if ((transaction.state === 'LINKED' || transaction.state === 'NOT_FOUND') && typeof transaction.id === 'string') {
    if (transaction.kind !== 'HOTEL_BOOKING' && transaction.kind !== 'RESTAURANT_ORDER') return null
    return {
      index: value.index,
      guest: 'NOT_ATTEMPTED',
      transaction: { state: transaction.state, kind: transaction.kind, id: transaction.id },
      existingReview: value.existingReview,
    }
  }
  return null
}

function isNumberText(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

function memberOf<T extends string>(value: unknown, allowed: Set<string>): T | null {
  return typeof value === 'string' && allowed.has(value) ? (value as T) : null
}

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value)
}
