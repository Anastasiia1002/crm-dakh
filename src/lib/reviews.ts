export const REVIEW_ANALYTICS_CAP = 5000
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
  SENT: 'Надіслано',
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
} as const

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

export type ReviewAnalytics = {
  hotel: AnalyticsBucket
  restaurantInternal: AnalyticsBucket
  restaurantChoice: AnalyticsBucket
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
  bookingId: string | null
  restaurantOrderId: string | null
  sourceCreatedAt: string | null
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
}

export type InvitationCreateResult = {
  status: string
  reason?: string
}

export type HistoricalIssue = { index: number; code: string }

export type HistoricalPreview = {
  ready: number[]
  issues: HistoricalIssue[]
}

export type HistoricalCommit = {
  created: number
  invitationsSent: number
  published: number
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
  params.set('page', String(filters.page))
  params.set('pageSize', String(filters.pageSize))
  return params.toString()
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
  return { hotel, restaurantInternal, restaurantChoice }
}

export function parseReviewList(body: unknown): ReviewListPage | null {
  if (!isRecord(body) || !Array.isArray(body.items) || !isRecord(body.pagination)) return null
  const items: ReviewListItem[] = []
  for (const item of body.items) {
    const parsed = parseReviewListItem(item)
    if (!parsed) return null
    items.push(parsed)
  }
  const pagination = body.pagination
  if (!isInt(pagination.page) || !isInt(pagination.pageSize) || !isInt(pagination.total) || !isInt(pagination.totalPages)) {
    return null
  }
  return {
    items,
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

export function parseGuestReviews(body: unknown): { items: ReviewListItem[] } | null {
  if (!isRecord(body) || !Array.isArray(body.items)) return null
  const items: ReviewListItem[] = []
  for (const item of body.items) {
    const parsed = parseReviewListItem(item)
    if (!parsed) return null
    items.push(parsed)
  }
  return { items }
}

export function parseInvitations(body: unknown): { items: InvitationItem[] } | null {
  if (!isRecord(body) || !Array.isArray(body.items)) return null
  const items: InvitationItem[] = []
  for (const item of body.items) {
    const parsed = parseInvitation(item)
    if (!parsed) return null
    items.push(parsed)
  }
  return { items }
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
  return { ready: body.ready, issues }
}

export function parseHistoricalCommit(body: unknown): HistoricalCommit | null {
  if (!isRecord(body) || !isInt(body.created) || !isInt(body.invitationsSent) || !isInt(body.published)) return null
  return { created: body.created, invitationsSent: body.invitationsSent, published: body.published }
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
    bookingId: value.bookingId,
    restaurantOrderId: value.restaurantOrderId,
    sourceCreatedAt: value.sourceCreatedAt,
  }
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
