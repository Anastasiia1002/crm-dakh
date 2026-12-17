import { ApiError } from '@/lib/api-error'

export type IdentityStatus = 'LINKED' | 'UNRESOLVED' | 'CONFLICT' | 'MANUALLY_LINKED'

export type ChoiceIdentity = {
  id: string
  externalCustomerId: string
  provider: 'CHOICE'
  status: IdentityStatus
  reason: string | null
  displayName: string | null
  email: string | null
  phone: string | null
  guest: { id: string; firstName: string; lastName: string } | null
}

export type ChoiceIdentityPage = {
  items: ChoiceIdentity[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}

const STATUSES: readonly IdentityStatus[] = ['LINKED', 'UNRESOLVED', 'CONFLICT', 'MANUALLY_LINKED']

const REASONS: Record<string, string> = {
  NO_CONTACT: 'Немає email і телефону',
  UNSAFE_NAME: 'Ім’я не можна зберегти',
  AMBIGUOUS_CONTACT: 'Кілька клієнтів збігаються',
  EMAIL_PHONE_CONFLICT: 'Email і телефон належать різним клієнтам',
  PHONE_EMAIL_MISMATCH: 'Телефон і email вказують на різних клієнтів',
  PHONE_NAME_MISMATCH: 'Ім’я не збігається з телефоном',
  EMAIL_MOVED: 'Email вже належить іншому клієнту',
}

const SOURCE_LABELS: Record<string, string> = {
  CHOICE: 'ChoiceQR',
  CSV: 'Імпорт CSV',
}

export function identityReasonLabel(reason: string | null) {
  if (!reason) return 'Потрібна перевірка'
  return REASONS[reason] ?? 'Потрібна перевірка'
}

export function guestSourceLabel(source: string) {
  return SOURCE_LABELS[source] ?? source
}

export function guestSourceSummary(sources: readonly string[]) {
  if (sources.length === 0) return 'Джерело невідоме'
  return sources.map(guestSourceLabel).join(', ')
}

export function identityCanCreate(identity: Pick<ChoiceIdentity, 'status'>) {
  return identity.status === 'UNRESOLVED'
}

export function identityQueuePath(query: { status?: 'UNRESOLVED' | 'CONFLICT'; page: number; pageSize: number }) {
  const params = new URLSearchParams()
  params.set('page', String(query.page))
  params.set('pageSize', String(query.pageSize))
  params.set('queue', 'review')
  if (query.status) params.set('status', query.status)
  return `/api/admin/reviews/external-identities?${params.toString()}`
}

export function parseChoiceIdentityPage(body: unknown): ChoiceIdentityPage {
  const record = objectOf(body, 'identity page')
  const pagination = objectOf(record.pagination, 'identity pagination')
  return {
    items: arrayOf(record.items, 'identities').map(parseIdentity),
    page: count(pagination.page, 'page'),
    pageSize: count(pagination.pageSize, 'page size'),
    total: count(pagination.total, 'total'),
    totalPages: count(pagination.totalPages, 'total pages'),
  }
}

export function identityActionError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 403) return 'Недостатньо прав для цієї дії.'
    if (error.code === 'IDENTITY_NOT_CREATABLE') return 'Цю особу потрібно пов’язати з наявним клієнтом.'
    if (error.code === 'CONFIRMATION_REQUIRED') return 'Дію потрібно підтвердити.'
    return error.message || 'Не вдалося зберегти'
  }
  return 'Не вдалося зберегти'
}

function parseIdentity(value: unknown): ChoiceIdentity {
  const row = objectOf(value, 'identity')
  const status = text(row.status, 'identity status')
  if (!STATUSES.includes(status as IdentityStatus)) throw new Error('Unknown identity status')
  const guest = row.guest === null || row.guest === undefined ? null : parseGuest(row.guest)
  return {
    id: text(row.id, 'identity id'),
    externalCustomerId: text(row.externalCustomerId, 'external customer id'),
    provider: 'CHOICE',
    status: status as IdentityStatus,
    reason: row.reason === null || row.reason === undefined ? null : text(row.reason, 'identity reason'),
    displayName: nullable(row.displayName),
    email: nullable(row.email),
    phone: nullable(row.phone),
    guest,
  }
}

function parseGuest(value: unknown) {
  const row = objectOf(value, 'linked guest')
  return {
    id: text(row.id, 'guest id'),
    firstName: text(row.firstName, 'guest first name'),
    lastName: surname(row.lastName),
  }
}

function objectOf(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`Expected ${label}`)
  return value as Record<string, unknown>
}

function arrayOf(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`Expected ${label}`)
  return value
}

function text(value: unknown, label: string) {
  if (typeof value !== 'string' || value.length === 0) throw new Error(`Expected ${label}`)
  return value
}

function surname(value: unknown) {
  if (typeof value !== 'string') throw new Error('Expected guest last name')
  return value
}

function nullable(value: unknown) {
  if (value === null || value === undefined) return null
  if (typeof value !== 'string') throw new Error('Expected text')
  return value
}

function count(value: unknown, label: string) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) throw new Error(`Expected ${label}`)
  return value
}
