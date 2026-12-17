import { ApiError } from '@/lib/api-error'
import type { AdminBookingSource, BookingStatus } from '@/types'

const STATUSES: readonly BookingStatus[] = ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED', 'NO_SHOW']
const SOURCES: readonly AdminBookingSource[] = ['WEBSITE', 'ADMIN', 'PHONE', 'EMAIL', 'OTHER']
const DATE = /^\d{4}-\d{2}-\d{2}$/
const MONEY = /^(0|[1-9]\d{0,7})(?:\.\d{1,2})?$/

export const LAST_VISIT_FILTERS = [
  'all',
  'over_30',
  'over_60',
  'over_90',
  'over_120',
  'over_180',
  'over_365',
  'over_730',
  'never',
] as const

export type LastVisitFilter = (typeof LAST_VISIT_FILTERS)[number]

export type AdminGuestListItem = {
  id: string
  firstName: string
  lastName: string
  email: string | null
  phone: string | null
  notes: string | null
  createdAt: string
  visitCount: number
  lastVisit: string | null
  sources: string[]
}

export type AdminGuestListPage = {
  items: AdminGuestListItem[]
  page: number
  limit: number
  total: number
  totalPages: number
}

export type AdminGuestIdentity = {
  id: string
  firstName: string
  lastName: string
  email: string | null
  phone: string | null
  country: string | null
  city: string | null
  notes: string | null
  createdAt: string
  contactShared: boolean
}

export type AdminGuestStats = {
  bookingsCount: number
  lastCheckIn: string | null
  completedStays: number
  visitCount: number
  lastVisit: string | null
  totalNights: number
  totalSpent: string
  currency: string
}

export type AdminGuestImportedStats = {
  stayCount: number
  lastStayOn: string | null
  nightCount: number
  spendAmount: string
  source: string
}

export type AdminGuestHistoryRoom = {
  roomId: string
  roomTypeId: string
  ratePlanId: string
  number: string
  roomTypeName: string
  displayLabel: string
}

export type AdminGuestHistoryItem = {
  id: string
  checkIn: string
  checkOut: string
  status: BookingStatus
  source: AdminBookingSource
  adults: number
  children: number
  rooms: AdminGuestHistoryRoom[]
  totalAmount: string
  currency: string
}

export type AdminGuestHistoryPage = {
  items: AdminGuestHistoryItem[]
  page: number
  limit: number
  total: number
  totalPages: number
}

export type GuestExternalProfile = {
  id: string
  provider: string
  status: string
  displayName: string | null
}

export type AdminGuestProfile = {
  guest: AdminGuestIdentity
  stats: AdminGuestStats
  importedStats: AdminGuestImportedStats | null
  externalProfiles: GuestExternalProfile[]
  sources: string[]
  history: AdminGuestHistoryItem[]
}

export type GuestDirectoryQuery = {
  page: number
  limit: number
  search?: string
  lastVisit?: LastVisitFilter
  visitCountMin?: number
  visitCountMax?: number
  registeredFrom?: string
  registeredTo?: string
  sort?: 'fullName' | 'phone' | 'visitCount' | 'lastVisit' | 'createdAt'
  order?: 'asc' | 'desc'
  source?: 'CHOICE' | 'UNKNOWN'
}

export function guestDirectoryIsUnfiltered(query: GuestDirectoryQuery) {
  return (
    !query.search?.trim() &&
    (!query.lastVisit || query.lastVisit === 'all') &&
    query.visitCountMin === undefined &&
    query.visitCountMax === undefined &&
    !query.registeredFrom &&
    !query.registeredTo &&
    !query.source
  )
}

export function guestHeadlineCounts(total: number, withoutVisits: number) {
  const safeTotal = Math.max(0, total)
  const never = Math.min(safeTotal, Math.max(0, withoutVisits))
  return { total: safeTotal, withoutVisits: never, withVisits: safeTotal - never }
}

export type GuestWriteInput = {
  firstName: string
  lastName: string
  email?: string
  phone?: string
  notes?: string
  confirmDuplicate?: boolean
  reuseContact?: boolean
}

export type GuestHistoryQuery = {
  page: number
  limit: number
}

export function guestDirectoryPath(query: GuestDirectoryQuery) {
  assertPage(query.page, query.limit)
  const params = new URLSearchParams()
  params.set('page', String(query.page))
  params.set('limit', String(query.limit))
  const search = query.search?.trim()
  if (search) params.set('search', search)
  if (query.lastVisit && query.lastVisit !== 'all') params.set('lastVisit', query.lastVisit)
  if (query.visitCountMin !== undefined) params.set('visitCountMin', String(query.visitCountMin))
  if (query.visitCountMax !== undefined) params.set('visitCountMax', String(query.visitCountMax))
  if (query.registeredFrom) params.set('registeredFrom', query.registeredFrom)
  if (query.registeredTo) params.set('registeredTo', query.registeredTo)
  if (query.sort) params.set('sort', query.sort)
  if (query.order) params.set('order', query.order)
  if (query.source) params.set('source', query.source)
  return `/api/admin/guests?${params.toString()}`
}

export function guestExportPath(query: GuestDirectoryQuery, format: 'csv' | 'xlsx') {
  const queryString = guestDirectoryPath(query).split('?')[1] ?? ''
  const params = new URLSearchParams(queryString)
  params.set('format', format)
  return `/api/admin/guests/export?${params.toString()}`
}

export function guestDuplicateCheckPath() {
  return '/api/admin/guests/duplicate-check'
}

export function guestCreatePath() {
  return '/api/admin/guests'
}

export function guestUpdatePath(id: string) {
  return `/api/admin/guests/${encodeURIComponent(id)}`
}

export function guestProfilePath(id: string) {
  return `/api/admin/guests/${encodeURIComponent(id)}`
}

export function guestImportPreviewPath() {
  return '/api/admin/guests/import/preview'
}

export function guestImportCommitPath() {
  return '/api/admin/guests/import/commit'
}

export function guestHistoryPath(id: string, query: GuestHistoryQuery) {
  assertPage(query.page, query.limit)
  const params = new URLSearchParams()
  params.set('page', String(query.page))
  params.set('limit', String(query.limit))
  return `/api/admin/guests/${encodeURIComponent(id)}/bookings?${params.toString()}`
}

export function parseGuestDirectoryPage(body: unknown): AdminGuestListPage {
  const record = objectOf(body, 'guest list')
  return {
    items: arrayOf(record.items, 'guest list items').map(parseListItem),
    ...parsePagination(record.pagination),
  }
}

export function parseGuestProfile(body: unknown): AdminGuestProfile {
  const record = objectOf(body, 'guest profile')
  return {
    guest: parseIdentity(record.guest),
    stats: parseStats(record.stats),
    importedStats: parseImportedStats(record.importedStats),
    externalProfiles: parseExternalProfiles(record.externalProfiles),
    sources: stringList(record.sources),
    history: arrayOf(record.history, 'guest profile history').map(parseHistoryItem),
  }
}

export function parseGuestHistoryPage(body: unknown): AdminGuestHistoryPage {
  const record = objectOf(body, 'guest history')
  return {
    items: arrayOf(record.items, 'guest history items').map(parseHistoryItem),
    ...parsePagination(record.pagination),
  }
}

/** Join server display labels. Does not rebuild a label from room number or price. */
export function guestStayRoomLabel(rooms: readonly { displayLabel: string }[]) {
  const labels = rooms.map((room) => room.displayLabel.trim()).filter((label) => label.length > 0)
  return labels.length > 0 ? labels.join(', ') : '—'
}

/** Visible ПІБ: surname then given name. An empty surname stays off the label. Patronymic is not stored. */
export function guestPib(firstName: string, lastName: string) {
  return [lastName, firstName].map((part) => part.trim()).filter((part) => part.length > 0).join(' ')
}

/** Initials follow the same surname-then-given order and omit a blank surname. */
export function guestInitials(firstName: string, lastName: string) {
  return [lastName, firstName]
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map((part) => part.charAt(0))
    .join('')
    .toLocaleUpperCase('uk')
}

export function guestPlaceLabel(country: string | null, city: string | null) {
  const parts = [country?.trim(), city?.trim()].filter((part): part is string => Boolean(part))
  return parts.length > 0 ? parts.join(', ') : '—'
}

export type GuestFailure = 'unauthorized' | 'forbidden' | 'missing' | 'unavailable'

export function guestFailure(error: unknown): GuestFailure {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'unauthorized'
    if (error.status === 403) return 'forbidden'
    if (error.status === 404) return 'missing'
  }
  return 'unavailable'
}

export function guestFailureMessage(failure: GuestFailure) {
  if (failure === 'unauthorized') return 'Сесія недійсна. Увійдіть знову.'
  if (failure === 'forbidden') return 'Недостатньо прав для перегляду гостей.'
  if (failure === 'missing') return 'Гостя не знайдено.'
  return 'Не вдалося завантажити дані гостей.'
}

/** User-facing copy for create/update 409s. Does not invent a guest id. */
export function guestSaveHint(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'GUEST_EMAIL_EXISTS') return 'Клієнт з таким email уже є в цьому готелі.'
    if (error.code === 'GUEST_EMAIL_IN_USE') return error.message
    if (error.code === 'GUEST_POSSIBLE_DUPLICATE') return error.message
    if (error.code === 'GUEST_CONTACT_SHARED') return error.message
    if (error.status === 403) return 'Недостатньо прав для цієї дії.'
    return error.message || 'Не вдалося зберегти'
  }
  return error instanceof Error ? error.message : 'Не вдалося зберегти'
}

function assertPage(page: number, limit: number) {
  if (!Number.isInteger(page) || page < 1) throw new Error('Guest page must be a positive integer')
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error('Guest page limit must be from 1 to 100')
}

function parseListItem(value: unknown): AdminGuestListItem {
  const row = objectOf(value, 'guest')
  return {
    id: text(row.id, 'guest id'),
    firstName: text(row.firstName, 'guest first name'),
    lastName: surname(row.lastName),
    email: nullableText(row.email, 'guest email'),
    phone: nullableText(row.phone, 'guest phone'),
    notes: nullableText(row.notes, 'guest notes'),
    createdAt: dateText(row.createdAt, 'registration date'),
    visitCount: count(row.visitCount, 'visit count'),
    lastVisit: nullableDate(row.lastVisit, 'last visit'),
    sources: stringList(row.sources),
  }
}

function stringList(value: unknown) {
  if (value === undefined || value === null) return []
  return arrayOf(value, 'sources').map((item) => text(item, 'source'))
}

function parseExternalProfiles(value: unknown): GuestExternalProfile[] {
  if (value === undefined || value === null) return []
  return arrayOf(value, 'external profiles').map((item) => {
    const row = objectOf(item, 'external profile')
    return {
      id: text(row.id, 'external profile id'),
      provider: text(row.provider, 'external profile provider'),
      status: text(row.status, 'external profile status'),
      displayName: nullableText(row.displayName, 'external profile name'),
    }
  })
}

function parseIdentity(value: unknown): AdminGuestIdentity {
  const row = objectOf(value, 'guest identity')
  return {
    id: text(row.id, 'guest id'),
    firstName: text(row.firstName, 'guest first name'),
    lastName: surname(row.lastName),
    email: nullableText(row.email, 'guest email'),
    phone: nullableText(row.phone, 'guest phone'),
    country: nullableText(row.country, 'guest country'),
    city: nullableText(row.city, 'guest city'),
    notes: nullableText(row.notes, 'guest notes'),
    createdAt: text(row.createdAt, 'guest created at'),
    contactShared: booleanOf(row.contactShared, 'guest contact shared'),
  }
}

function parseStats(value: unknown): AdminGuestStats {
  const row = objectOf(value, 'guest stats')
  return {
    bookingsCount: count(row.bookingsCount, 'bookings count'),
    lastCheckIn: nullableDate(row.lastCheckIn, 'last check-in'),
    completedStays: count(row.completedStays, 'completed stays'),
    visitCount: count(row.visitCount, 'visit count'),
    lastVisit: nullableDate(row.lastVisit, 'last visit'),
    totalNights: count(row.totalNights, 'total nights'),
    totalSpent: money(row.totalSpent, 'total spent'),
    currency: text(row.currency, 'currency'),
  }
}

function parseImportedStats(value: unknown): AdminGuestImportedStats | null {
  if (value === undefined || value === null) return null
  const row = objectOf(value, 'imported stats')
  return {
    stayCount: row.stayCount == null ? 0 : count(row.stayCount, 'imported stay count'),
    lastStayOn: nullableDate(row.lastStayOn, 'imported last stay'),
    nightCount: row.nightCount == null ? 0 : count(row.nightCount, 'imported night count'),
    spendAmount: row.spendAmount == null ? '0.00' : money(row.spendAmount, 'imported spend'),
    source: text(row.source, 'imported source'),
  }
}

function parseHistoryItem(value: unknown): AdminGuestHistoryItem {
  const row = objectOf(value, 'guest booking')
  const status = text(row.status, 'booking status')
  const source = text(row.source, 'booking source')
  if (!STATUSES.includes(status as BookingStatus)) throw new Error(`Unexpected booking status: ${status}`)
  if (!SOURCES.includes(source as AdminBookingSource)) throw new Error(`Unexpected booking source: ${source}`)
  return {
    id: text(row.id, 'booking id'),
    checkIn: dateText(row.checkIn, 'check-in'),
    checkOut: dateText(row.checkOut, 'check-out'),
    status: status as BookingStatus,
    source: source as AdminBookingSource,
    adults: count(row.adults, 'adults'),
    children: count(row.children, 'children'),
    rooms: arrayOf(row.rooms, 'booking rooms').map(parseRoom),
    totalAmount: money(row.totalAmount, 'total amount'),
    currency: text(row.currency, 'currency'),
  }
}

function parseRoom(value: unknown): AdminGuestHistoryRoom {
  const row = objectOf(value, 'booking room')
  return {
    roomId: text(row.roomId, 'room id'),
    roomTypeId: text(row.roomTypeId, 'room type id'),
    ratePlanId: text(row.ratePlanId, 'rate plan id'),
    number: text(row.number, 'room number'),
    roomTypeName: text(row.roomTypeName, 'room type name'),
    displayLabel: text(row.displayLabel, 'room display label'),
  }
}

function parsePagination(value: unknown) {
  const row = objectOf(value, 'pagination')
  return {
    page: countAtLeast(row.page, 1, 'page'),
    limit: countAtLeast(row.limit, 1, 'limit'),
    total: count(row.total, 'total'),
    totalPages: count(row.totalPages, 'total pages'),
  }
}

function objectOf(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`Invalid ${label}`)
  return value as Record<string, unknown>
}

function arrayOf(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`Invalid ${label}`)
  return value
}

function text(value: unknown, label: string) {
  if (typeof value !== 'string' || value.trim().length === 0) throw new Error(`Invalid ${label}`)
  return value
}

/** lastName is required by the API and may be an empty string for a single-token name. */
function surname(value: unknown) {
  if (typeof value !== 'string') throw new Error('Invalid guest last name')
  return value
}

function nullableText(value: unknown, label: string) {
  if (value === null) return null
  if (typeof value !== 'string') throw new Error(`Invalid ${label}`)
  const trimmed = value.trim()
  return trimmed.length > 0 ? value : null
}

function dateText(value: unknown, label: string) {
  const raw = text(value, label)
  if (!DATE.test(raw)) throw new Error(`Invalid ${label}`)
  return raw
}

function nullableDate(value: unknown, label: string) {
  if (value === null) return null
  return dateText(value, label)
}

function count(value: unknown, label: string) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) throw new Error(`Invalid ${label}`)
  return value
}

function countAtLeast(value: unknown, min: number, label: string) {
  const parsed = count(value, label)
  if (parsed < min) throw new Error(`Invalid ${label}`)
  return parsed
}

function booleanOf(value: unknown, label: string) {
  if (typeof value !== 'boolean') throw new Error(`Invalid ${label}`)
  return value
}

function money(value: unknown, label: string) {
  const raw = text(value, label)
  if (!MONEY.test(raw)) throw new Error(`Invalid ${label}`)
  return raw
}
