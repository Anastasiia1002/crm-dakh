import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { exportAuditEvents } from '@/api/audit'
import { DateRangePicker } from '@/components/dates/DateRangePicker'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Pagination } from '@/components/ui/pagination'
import { QueryErrorState } from '@/components/ui/page-status'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { EmptyState, LoadingState } from '@/components/ui/states'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuditLog } from '@/hooks/useAuditLog'
import { useAuth } from '@/hooks/useAuth'
import { useUsers } from '@/hooks/useHotel'
import {
  AUDIT_CATEGORIES,
  auditCategoryLabel,
  auditActorRoleLabel,
  entityHref,
  formatAuditDetails,
  isAuditUnavailable,
  operationalAuditCategories,
  type AuditCategory,
  type AuditEvent,
} from '@/lib/admin-audit'
import { formatDateTimeKyiv } from '@/lib/format'
import { canAccessUsersManagement, canExportAudit, canReadAudit } from '@/lib/roles'

const PAGE_SIZE = 20
const ENTITY_TYPES = [
  { value: 'Booking', label: 'Бронювання' },
  { value: 'Guest', label: 'Гість' },
  { value: 'Room', label: 'Номер' },
  { value: 'RoomType', label: 'Тип розміщення' },
  { value: 'RoomBlock', label: 'Блокування' },
  { value: 'Hotel', label: 'Готель' },
  { value: 'BookingSettings', label: 'Налаштування бронювання' },
  { value: 'PromoCode', label: 'Промокод' },
  { value: 'Service', label: 'Послуга' },
  { value: 'AdminUser', label: 'Користувач' },
  { value: 'AdminInvitation', label: 'Запрошення' },
  { value: 'AdminPermissionOverride', label: 'Індивідуальні доступи' },
  { value: 'HotelRoleGrant', label: 'Доступи ролі' },
  { value: 'RatePlan', label: 'Тариф' },
]

function isAuditCategory(value: string | null): value is AuditCategory {
  return Boolean(value && (AUDIT_CATEGORIES as readonly string[]).includes(value))
}

export function AuditLogPanel() {
  const { user } = useAuth()
  const canRead = canReadAudit(user)
  const canExport = canExportAudit(user)
  const canListStaff = canAccessUsersManagement(user)
  const [params, setParams] = useSearchParams()
  const dateFrom = params.get('dateFrom') ?? ''
  const dateTo = params.get('dateTo') ?? ''
  const actorId = params.get('actorId') ?? 'all'
  const category = isAuditCategory(params.get('category')) ? (params.get('category') as AuditCategory) : 'all'
  const entityType = params.get('entityType') ?? 'all'
  const page = Math.max(1, Number.parseInt(params.get('page') ?? '1', 10) || 1)
  const [selected, setSelected] = useState<AuditEvent | null>(null)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)

  const categories = canExport ? AUDIT_CATEGORIES : operationalAuditCategories
  const filters = useMemo(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      actorId: actorId === 'all' ? undefined : actorId,
      category: category === 'all' ? undefined : category,
      entityType: entityType === 'all' ? undefined : entityType,
    }),
    [actorId, category, dateFrom, dateTo, entityType, page],
  )
  const audit = useAuditLog(filters, { enabled: canRead })
  const staff = useUsers({ page: 1, limit: 100 }, { enabled: canRead && canListStaff })

  function patchFilters(patch: {
    dateFrom?: string
    dateTo?: string
    actorId?: string
    category?: AuditCategory | 'all'
    entityType?: string
    page?: number
  }) {
    const next = new URLSearchParams(params)
    next.set('tab', 'audit')
    const nextDateFrom = patch.dateFrom ?? dateFrom
    const nextDateTo = patch.dateTo ?? dateTo
    const nextActorId = patch.actorId ?? actorId
    const nextCategory = patch.category ?? category
    const nextEntityType = patch.entityType ?? entityType
    const resetsPage = patch.dateFrom !== undefined || patch.dateTo !== undefined || patch.actorId !== undefined || patch.category !== undefined || patch.entityType !== undefined
    const nextPage = patch.page ?? (resetsPage ? 1 : page)

    if (nextDateFrom) next.set('dateFrom', nextDateFrom)
    else next.delete('dateFrom')
    if (nextDateTo) next.set('dateTo', nextDateTo)
    else next.delete('dateTo')
    if (nextActorId && nextActorId !== 'all') next.set('actorId', nextActorId)
    else next.delete('actorId')
    if (nextCategory && nextCategory !== 'all') next.set('category', nextCategory)
    else next.delete('category')
    if (nextEntityType && nextEntityType !== 'all') next.set('entityType', nextEntityType)
    else next.delete('entityType')
    if (nextPage > 1) next.set('page', String(nextPage))
    else next.delete('page')
    setParams(next)
  }

  if (!canRead) {
    return (
      <div className="max-w-xl space-y-3 py-4">
        <h2 className="font-serif text-[1.7rem] font-medium">Немає доступу</h2>
        <p className="text-sm text-muted-foreground">Журнал дій недоступний для вашої ролі.</p>
      </div>
    )
  }

  if (audit.isLoading && !audit.data) return <LoadingState />
  if (audit.error) {
    if (isAuditUnavailable(audit.error)) {
      return (
        <div className="max-w-xl space-y-3 py-4">
          <h2 className="font-serif text-[1.7rem] font-medium">Журнал дій</h2>
          <p className="text-sm text-muted-foreground">
            Журнал дій ще не підключений на сервері. Сторінка доступна, записи зʼявляться після оновлення backend.
          </p>
        </div>
      )
    }
    return <QueryErrorState error={audit.error} onRetry={() => void audit.refetch()} />
  }

  const items = audit.data?.items ?? []
  const total = audit.data?.pagination.total ?? 0
  const staffItems = staff.data?.items ?? []
  const actorInList = staffItems.some((person) => person.id === actorId)

  async function onExport() {
    setExporting(true)
    setExportError(null)
    try {
      const blob = await exportAuditEvents({
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        actorId: filters.actorId,
        category: filters.category,
        entityType: filters.entityType,
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'zhurnal-dii.csv'
      link.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Не вдалося експортувати журнал')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className="max-w-3xl text-sm text-muted-foreground">
          Журнал змін у готелі доступний власнику. Паролі й секрети сюди не потрапляють. Час за київським поясом.
          Записи не редагуються.
        </p>
        {canExport ? (
          <Button variant="outline" onClick={() => void onExport()} disabled={exporting}>
            {exporting ? 'Експорт…' : 'Експортувати CSV'}
          </Button>
        ) : null}
      </div>
      {exportError ? <p className="text-sm text-destructive">{exportError}</p> : null}

      <div className="filter-toolbar grid gap-3 rounded-md border border-border bg-surface p-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="date-range-filter space-y-1 text-sm sm:col-span-2">
          <span className="text-muted-foreground">Період</span>
          <DateRangePicker
            start={dateFrom}
            end={dateTo}
            allowPast
            onChange={({ start, end }) => patchFilters({ dateFrom: start, ...(end ? { dateTo: end } : {}) })}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="text-muted-foreground">Співробітник</span>
          <Select
            value={actorId}
            onValueChange={(value) => {
              patchFilters({ actorId: value })
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Усі" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Усі</SelectItem>
              {staffItems.map((person) => (
                <SelectItem key={person.id} value={person.id}>
                  {person.firstName} {person.lastName}
                </SelectItem>
              ))}
              {!actorInList && actorId !== 'all' ? <SelectItem value={actorId}>{actorId}</SelectItem> : null}
            </SelectContent>
          </Select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="text-muted-foreground">Категорія</span>
          <Select
            value={category}
            onValueChange={(value) => {
              patchFilters({ category: value as AuditCategory | 'all' })
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Усі" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Усі</SelectItem>
              {categories.map((item) => (
                <SelectItem key={item} value={item}>
                  {auditCategoryLabel[item]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="text-muted-foreground">Сутність</span>
          <Select
            value={entityType}
            onValueChange={(value) => {
              patchFilters({ entityType: value })
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Усі" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Усі</SelectItem>
              {ENTITY_TYPES.filter((item) => canExport || !['AdminUser', 'AdminInvitation', 'AdminPermissionOverride', 'HotelRoleGrant', 'RatePlan'].includes(item.value)).map(
                (item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
        </label>
      </div>

      {items.length === 0 ? (
        <EmptyState>Записів за вибраними фільтрами немає.</EmptyState>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Час</TableHead>
              <TableHead>Співробітник</TableHead>
              <TableHead>Дія</TableHead>
              <TableHead>Категорія</TableHead>
              <TableHead>Сутність</TableHead>
              <TableHead stickyActions>
                <span className="sr-only">Деталі</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => {
              const href = entityHref(item.entityType, item.entityId)
              return (
                <TableRow key={item.id}>
                  <TableCell className="whitespace-nowrap">{formatDateTimeKyiv(item.createdAt)}</TableCell>
                  <TableCell>
                    <div>{item.actor?.displayName ?? 'Система / невідомо'}</div>
                    <div className="text-xs text-muted-foreground">{auditActorRoleLabel(item.actor?.role)}</div>
                  </TableCell>
                  <TableCell>
                    <div>{item.description}</div>
                    {item.outcome === 'failure' ? (
                      <Badge tone="warning" className="mt-1">
                        Невдача
                      </Badge>
                    ) : null}
                  </TableCell>
                  <TableCell>{auditCategoryLabel[item.category]}</TableCell>
                  <TableCell>
                    {href ? (
                      <Link to={href} className="underline-offset-2 hover:underline">
                        {item.entityLabel}
                      </Link>
                    ) : (
                      item.entityLabel
                    )}
                  </TableCell>
                  <TableCell stickyActions className="text-right">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Деталі: ${item.description}`}
                      onClick={() => setSelected(item)}
                    >
                      Деталі
                    </Button>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}

      <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={(nextPage) => patchFilters({ page: nextPage })} />

      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selected?.description ?? 'Деталі дії'}</DialogTitle>
          </DialogHeader>
          {selected ? (
            <dl className="space-y-3 text-sm">
              <Detail label="Час" value={formatDateTimeKyiv(selected.createdAt)} />
              <Detail label="Співробітник" value={selected.actor?.displayName ?? 'Система / невідомо'} />
              <Detail label="Роль" value={auditActorRoleLabel(selected.actor?.role)} />
              <Detail label="Код дії" value={selected.action} />
              <Detail label="Категорія" value={auditCategoryLabel[selected.category]} />
              <Detail
                label="Сутність"
                value={
                  selected.entityId
                    ? `${selected.entityLabel} (${selected.entityId})`
                    : selected.entityLabel
                }
              />
              <div>
                <dt className="text-muted-foreground">Деталі</dt>
                <dd className="mt-1 space-y-1">
                  {formatAuditDetails(selected, staffItems).length > 0 ? (
                    formatAuditDetails(selected, staffItems).map((line) => <p key={line}>{line}</p>)
                  ) : (
                    <p>Немає</p>
                  )}
                </dd>
              </div>
            </dl>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-0.5">{value}</dd>
    </div>
  )
}
