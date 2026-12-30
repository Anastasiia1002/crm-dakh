import { ApiError } from '@/lib/api-error'
import { userRoleLabel } from '@/lib/labels'
import type { UserRole } from '@/types'
import { mapBackendRole } from '@/lib/roles'

const PERMISSION_AUDIT_LABELS: Record<string, string> = {
  'bookings.read': 'Бронювання: перегляд',
  'bookings.create': 'Бронювання: створення',
  'bookings.update': 'Бронювання: редагування',
  'bookings.cancel': 'Бронювання: скасування',
  'bookings.check_in': 'Бронювання: заселення і виселення',
  'bookings.reassign': 'Бронювання: переселення',
  'bookings.promo': 'Бронювання: промокод',
  'guests.read': 'Клієнти: перегляд',
  'guests.create': 'Клієнти: створення',
  'guests.update': 'Клієнти: редагування',
  'guests.export': 'Клієнти: експорт',
  'guests.import': 'Клієнти: імпорт',
  'accommodations.read': 'Номери і будиночки: перегляд',
  'accommodations.write': 'Номери і будиночки: редагування каталогу',
  'accommodations.availability': 'Номери і будиночки: блокування дат',
  'pricing.read': 'Ціни: перегляд',
  'pricing.update': 'Ціни: редагування',
  'promos.read': 'Промокоди: перегляд',
  'promos.update': 'Промокоди: редагування',
  'services.read': 'Послуги: перегляд',
  'services.update': 'Послуги: редагування',
  'users.read': 'Користувачі: перегляд',
  'users.create': 'Користувачі: створення',
  'users.invite': 'Користувачі: запрошення',
  'users.update': 'Користувачі: редагування',
  'users.deactivate': 'Користувачі: деактивація',
  'users.password': 'Користувачі: пароль',
  'users.sessions': 'Користувачі: сесії',
  'users.roles.manage': 'Користувачі: керування доступами',
  'settings.read': 'Налаштування готелю: перегляд',
  'settings.update': 'Налаштування готелю: редагування',
  'dashboard.read': 'Огляд: перегляд',
  'analytics.read': 'Аналітика: перегляд',
  'notices.read': 'Сповіщення: перегляд',
  'audit.read': 'Журнал дій: перегляд',
  'audit.export': 'Журнал дій: експорт',
  'reviews.read': 'Відгуки: перегляд',
  'reviews.moderate': 'Відгуки: модерація',
  'reviews.invitations.read': 'Відгуки: перегляд історії розсилок',
  'reviews.invitations.manage': 'Відгуки: керування розсилками',
  'integrations.read': 'Інтеграції: перегляд',
  'integrations.sync': 'Інтеграції: синхронізація',
}

const OVERRIDE_STATE_LABELS: Record<string, string> = {
  allow: 'Дозволити',
  deny: 'Заборонити',
  inherit: 'За роллю',
}

const SECRET_DETAIL_KEY = /password|passwd|token|secret|hash|authorization|api[_-]?key|jwt|cookie|credential/i

export const AUDIT_CATEGORIES = [
  'auth',
  'staff',
  'booking',
  'guest',
  'accommodation',
  'pricing',
  'promo',
  'service',
  'settings',
  'other',
] as const

export type AuditCategory = (typeof AUDIT_CATEGORIES)[number]

export const auditCategoryLabel: Record<AuditCategory, string> = {
  auth: 'Автентифікація',
  staff: 'Персонал',
  booking: 'Бронювання',
  guest: 'Гості',
  accommodation: 'Розміщення',
  pricing: 'Тарифи',
  promo: 'Промокоди',
  service: 'Послуги',
  settings: 'Налаштування',
  other: 'Інше',
}

export const operationalAuditCategories: AuditCategory[] = [
  'booking',
  'guest',
  'accommodation',
  'promo',
  'service',
  'settings',
  'other',
]

export type AuditActor = {
  id: string
  displayName: string
  role: UserRole | null
  active: boolean | null
}

export type AuditEvent = {
  id: string
  createdAt: string
  actor: AuditActor | null
  action: string
  category: AuditCategory
  entityType: string
  entityLabel: string
  entityId: string | null
  description: string
  details: Record<string, unknown> | null
  outcome: 'success' | 'failure'
}

export type AuditPage = {
  items: AuditEvent[]
  pagination: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}

export type AuditListQuery = {
  dateFrom?: string
  dateTo?: string
  actorId?: string
  action?: string
  entityType?: string
  entityId?: string
  category?: AuditCategory
  page?: number
  pageSize?: number
}

export function isAuditUnavailable(error: unknown) {
  return error instanceof ApiError && error.status === 404
}

export function auditActorRoleLabel(role: UserRole | null | undefined): string {
  if (!role) return '—'
  if (role === 'receptionist') return 'Рецепціоніст'
  return userRoleLabel[role]
}

export function entityHref(entityType: string, entityId: string | null): string | null {
  if (!entityId) return null
  if (entityType === 'Booking') return `/admin/bookings/${entityId}`
  if (entityType === 'Guest') return `/admin/guests/${entityId}`
  if (entityType === 'AdminUser' || entityType === 'AdminPermissionOverride') return `/admin/users/${entityId}/edit`
  return null
}

export function auditPermissionLabel(key: string): string {
  return PERMISSION_AUDIT_LABELS[key] ?? key
}

export function formatAuditDetails(
  event: Pick<AuditEvent, 'action' | 'details' | 'entityId'>,
  staff: readonly { id: string; firstName: string; lastName: string }[] = [],
): string[] {
  const details = event.details
  if (!details) return []
  const lines: string[] = []
  const role = typeof details.role === 'string' ? roleLabelFromAudit(details.role) : null
  if (role) lines.push(`Роль: ${role}`)
  const targetId = typeof details.targetAdminUserId === 'string' ? details.targetAdminUserId : event.entityId
  if (targetId && (event.action.startsWith('admin_user.permission_overrides_') || event.action === 'admin_user.role_changed')) {
    const person = staff.find((item) => item.id === targetId)
    lines.push(person ? `Працівник: ${person.firstName} ${person.lastName}`.trim() : 'Працівник зазначений у записі')
  }
  pushPermissionList(lines, 'Додано', details.added)
  pushPermissionList(lines, 'Прибрано', details.removed)
  pushOverrideChanges(lines, details.changed)
  pushPermissionList(lines, 'Скинуто', details.cleared)
  if (lines.length > 0) return lines
  return Object.entries(details)
    .filter(([key]) => !SECRET_DETAIL_KEY.test(key))
    .map(([key, value]) => `${key}: ${safeDetailValue(value)}`)
}

function roleLabelFromAudit(role: string): string {
  try {
    return userRoleLabel[mapBackendRole(role)]
  } catch {
    return role
  }
}

function pushPermissionList(lines: string[], title: string, raw: unknown) {
  const items = splitAuditList(raw).map((item) => formatOverrideToken(item))
  if (items.length > 0) lines.push(`${title}: ${items.join(', ')}`)
}

function pushOverrideChanges(lines: string[], raw: unknown) {
  const items = splitAuditList(raw).map((item) => {
    const [key, rest] = item.split(':')
    if (!key || !rest || !rest.includes('->')) return formatOverrideToken(item)
    const [before, after] = rest.split('->')
    return `${auditPermissionLabel(key)} (${OVERRIDE_STATE_LABELS[before] ?? before} → ${OVERRIDE_STATE_LABELS[after] ?? after})`
  })
  if (items.length > 0) lines.push(`Змінено: ${items.join(', ')}`)
}

function splitAuditList(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.filter((item): item is string => typeof item === 'string' && item.length > 0)
  if (typeof raw !== 'string' || raw.length === 0) return []
  return raw.split(',').map((item) => item.trim()).filter(Boolean)
}

function formatOverrideToken(item: string): string {
  const [key, state] = item.split('=')
  if (!key) return item
  if (!state) return auditPermissionLabel(key)
  return `${auditPermissionLabel(key)} (${OVERRIDE_STATE_LABELS[state] ?? state})`
}

function safeDetailValue(value: unknown): string {
  if (value == null) return '—'
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value)
  return JSON.stringify(value)
}

export function parseAuditPage(raw: unknown): AuditPage {
  if (!raw || typeof raw !== 'object') {
    throw new ApiError('Некоректна відповідь журналу дій', 0, 'AUDIT_INVALID')
  }
  const body = raw as {
    items?: unknown
    pagination?: {
      page?: unknown
      pageSize?: unknown
      total?: unknown
      totalPages?: unknown
    }
  }
  if (!Array.isArray(body.items) || !body.pagination || typeof body.pagination !== 'object') {
    throw new ApiError('Некоректна відповідь журналу дій', 0, 'AUDIT_INVALID')
  }
  return {
    items: body.items.map(parseAuditEvent),
    pagination: {
      page: numberOr(body.pagination.page, 1),
      pageSize: numberOr(body.pagination.pageSize, 20),
      total: numberOr(body.pagination.total, 0),
      totalPages: numberOr(body.pagination.totalPages, 0),
    },
  }
}

function parseAuditEvent(raw: unknown): AuditEvent {
  if (!raw || typeof raw !== 'object') {
    throw new ApiError('Некоректний запис журналу дій', 0, 'AUDIT_INVALID')
  }
  const row = raw as Record<string, unknown>
  if (typeof row.id !== 'string' || typeof row.createdAt !== 'string' || typeof row.action !== 'string') {
    throw new ApiError('Некоректний запис журналу дій', 0, 'AUDIT_INVALID')
  }
  const category = AUDIT_CATEGORIES.includes(row.category as AuditCategory) ? (row.category as AuditCategory) : 'other'
  return {
    id: row.id,
    createdAt: row.createdAt,
    actor: parseActor(row.actor),
    action: row.action,
    category,
    entityType: typeof row.entityType === 'string' ? row.entityType : '',
    entityLabel: typeof row.entityLabel === 'string' ? row.entityLabel : '',
    entityId: typeof row.entityId === 'string' ? row.entityId : null,
    description: typeof row.description === 'string' ? row.description : row.action,
    details: row.details && typeof row.details === 'object' && !Array.isArray(row.details) ? (row.details as Record<string, unknown>) : null,
    outcome: row.outcome === 'failure' ? 'failure' : 'success',
  }
}

function parseActor(raw: unknown): AuditActor | null {
  if (!raw || typeof raw !== 'object') return null
  const actor = raw as Record<string, unknown>
  if (typeof actor.id !== 'string' || typeof actor.displayName !== 'string') return null
  let role: UserRole | null = null
  if (typeof actor.role === 'string') {
    try {
      role = mapBackendRole(actor.role)
    } catch {
      role = null
    }
  }
  return {
    id: actor.id,
    displayName: actor.displayName,
    role,
    active: typeof actor.active === 'boolean' ? actor.active : null,
  }
}

function numberOr(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}
