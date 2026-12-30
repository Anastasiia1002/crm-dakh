import { Link, useSearchParams } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { AccessDenied } from '@/components/ui/access-denied'
import { DateRangePicker } from '@/components/dates/DateRangePicker'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { Pagination } from '@/components/ui/pagination'
import { PageSkeleton, QueryErrorState } from '@/components/ui/page-status'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { EmptyState } from '@/components/ui/states'
import {
  MobileCard,
  MobileCardBadges,
  MobileCardDetail,
  MobileCardDetails,
  MobileCardHeader,
  MobileList,
} from '@/components/ui/mobile-list'
import { useAuth } from '@/hooks/useAuth'
import { useInquiries } from '@/hooks/useInquiries'
import { formatDate, formatDateTimeKyiv, formatMoneyAmount } from '@/lib/format'
import {
  assignedUnitName,
  type GuestReadiness,
  type InquiryProcessing,
  type InquiryStatus,
} from '@/lib/inquiries'
import { inquiryProcessingLabel, inquiryReadinessLabel, inquirySourceLabel } from '@/lib/labels'
import { hasPermission } from '@/lib/permissions'

const PAGE_SIZE = 20

function statusFilter(value: string | null): InquiryStatus | undefined {
  return value === 'OPEN' || value === 'CLOSED' ? value : undefined
}

function readinessFilter(value: string | null): GuestReadiness | 'UNKNOWN' | undefined {
  if (value === 'UNKNOWN' || value === 'EXPLORING' || value === 'AWAITING_GUEST' || value === 'READY_TO_BOOK' || value === 'NOT_INTERESTED') {
    return value
  }
  return undefined
}

export function InquiriesPage() {
  const { user } = useAuth()
  const canRead = hasPermission(user, 'bookings.read')
  const [searchParams, setSearchParams] = useSearchParams()
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const status = statusFilter(searchParams.get('status'))
  const guestReadiness = readinessFilter(searchParams.get('guestReadiness'))
  const search = searchParams.get('search') ?? ''
  const checkinFrom = searchParams.get('checkinFrom') ?? ''
  const checkinTo = searchParams.get('checkinTo') ?? ''
  const recentlyUpdated = searchParams.get('recentlyUpdated') === 'true'
  const requiresReview = searchParams.get('requiresReview') === 'true'
  const query = useInquiries(
    {
      page,
      limit: PAGE_SIZE,
      status,
      source: 'INSTAGRAM',
      guestReadiness,
      search: search.trim() || undefined,
      checkinFrom: checkinFrom || undefined,
      checkinTo: checkinTo || undefined,
      recentlyUpdated,
      requiresReview,
    },
    canRead,
  )

  function patchParams(next: Record<string, string | undefined>) {
    const params = new URLSearchParams(searchParams)
    for (const [key, value] of Object.entries(next)) {
      if (value) params.set(key, value)
      else params.delete(key)
    }
    if (!('page' in next)) params.delete('page')
    setSearchParams(params)
  }

  if (!canRead) {
    return <AccessDenied detail="Запити доступні співробітникам із правом переглядати бронювання." />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Запити"
        description="Запити з Instagram. Це не підтверджені бронювання, і вони не входять в аналітику бронювань."
      />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <label className="space-y-1 text-sm">
          <span className="text-muted-foreground">Пошук гостя</span>
          <Input
            value={search}
            placeholder="Імʼя або телефон"
            onChange={(event) => patchParams({ search: event.target.value || undefined })}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="text-muted-foreground">Заїзд від</span>
          <DateRangePicker
            mode="single"
            start={checkinFrom}
            allowPast
            allowClear
            placeholder="Оберіть дату"
            onChange={({ start }) => patchParams({ checkinFrom: start || undefined })}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="text-muted-foreground">Заїзд до</span>
          <DateRangePicker
            mode="single"
            start={checkinTo}
            allowPast
            allowClear
            placeholder="Оберіть дату"
            onChange={({ start }) => patchParams({ checkinTo: start || undefined })}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="text-muted-foreground">Готовність гостя</span>
          <select
            className="h-11 w-full rounded-md border border-border bg-surface px-3 text-sm"
            value={guestReadiness ?? ''}
            onChange={(event) => patchParams({ guestReadiness: event.target.value || undefined })}
          >
            <option value="">Усі</option>
            <option value="UNKNOWN">Не зазначено</option>
            <option value="EXPLORING">Вивчає варіанти</option>
            <option value="AWAITING_GUEST">Чекаємо відповідь гостя</option>
            <option value="READY_TO_BOOK">Готовий бронювати</option>
            <option value="NOT_INTERESTED">Не зацікавлений</option>
          </select>
        </label>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Фільтр статусу запитів">
        <FilterButton active={!status && !requiresReview} onClick={() => patchParams({ status: undefined, requiresReview: undefined })}>
          Усі
        </FilterButton>
        <FilterButton active={status === 'OPEN'} onClick={() => patchParams({ status: 'OPEN', requiresReview: undefined })}>
          Відкриті
        </FilterButton>
        <FilterButton active={status === 'CLOSED'} onClick={() => patchParams({ status: 'CLOSED', requiresReview: undefined })}>
          Закриті
        </FilterButton>
        <FilterButton active={requiresReview} onClick={() => patchParams({ requiresReview: requiresReview ? undefined : 'true' })}>
          Потребують перегляду
        </FilterButton>
        <FilterButton active={recentlyUpdated} onClick={() => patchParams({ recentlyUpdated: recentlyUpdated ? undefined : 'true' })}>
          Нещодавно оновлені
        </FilterButton>
      </div>
      {query.isLoading && !query.data ? <PageSkeleton label="Завантажуємо запити…" /> : null}
      {query.isFetching && query.data ? <p className="text-xs text-muted-foreground">Оновлення списку…</p> : null}
      {query.isError ? (
        <QueryErrorState error={query.error} title="Не вдалося завантажити запити." onRetry={() => void query.refetch()} />
      ) : null}
      {query.data && query.data.items.length === 0 ? <EmptyState>Запитів поки немає.</EmptyState> : null}
      {query.data && query.data.items.length > 0 ? (
        <>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Гість</TableHead>
                  <TableHead>Проживання</TableHead>
                  <TableHead>Гості</TableHead>
                  <TableHead>Розміщення</TableHead>
                  <TableHead>Сума</TableHead>
                  <TableHead>Статус</TableHead>
                  <TableHead>Оновлено</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.items.map((inquiry) => (
                  <TableRow key={inquiry.id}>
                    <TableCell>
                      <Link className="font-medium underline-offset-4 hover:underline" to={`/admin/inquiries/${inquiry.id}`}>
                        {inquiry.guest.name}
                      </Link>
                      <div className="text-xs text-muted-foreground">{inquiry.guest.phone ?? inquiry.guest.email ?? 'Контакт не вказано'}</div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <Badge tone="neutral">{inquirySourceLabel[inquiry.source]}</Badge>
                        {inquiry.requiresReview ? <Badge tone="warning">Оновлено гостем</Badge> : null}
                        {inquiry.bookingId ? <Badge tone="confirmed">Є бронювання</Badge> : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      {formatDate(inquiry.checkin)} — {formatDate(inquiry.checkout)}
                    </TableCell>
                    <TableCell>
                      {inquiry.adults} дор. · {inquiry.children} діт.
                    </TableCell>
                    <TableCell>{assignedUnitName(inquiry) ?? inquiry.requestedAccommodationName ?? inquiry.categoryName ?? 'Не обрано'}</TableCell>
                    <TableCell>{inquiry.quotedTotalPrice ? formatMoneyAmount(inquiry.quotedTotalPrice) : '—'}</TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <Badge tone={processingTone(inquiry.processing)}>{inquiryProcessingLabel[inquiry.processing]}</Badge>
                        <div className="text-xs text-muted-foreground">
                          {inquiryReadinessLabel[inquiry.guestReadiness ?? 'UNKNOWN']}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>{formatDateTimeKyiv(inquiry.updatedAt)}</div>
                      <div className="text-xs text-muted-foreground">Створено {formatDateTimeKyiv(inquiry.createdAt)}</div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <MobileList>
            {query.data.items.map((inquiry) => (
              <MobileCard key={inquiry.id}>
                <MobileCardHeader
                  title={
                    <Link className="underline-offset-4 hover:underline" to={`/admin/inquiries/${inquiry.id}`}>
                      {inquiry.guest.name}
                    </Link>
                  }
                />
                <MobileCardBadges>
                  <Badge tone="neutral">{inquirySourceLabel[inquiry.source]}</Badge>
                  <Badge tone={processingTone(inquiry.processing)}>{inquiryProcessingLabel[inquiry.processing]}</Badge>
                  {inquiry.requiresReview ? <Badge tone="warning">Оновлено гостем</Badge> : null}
                </MobileCardBadges>
                <MobileCardDetails>
                  <MobileCardDetail label="Контакт">{inquiry.guest.phone ?? inquiry.guest.email ?? 'Не вказано'}</MobileCardDetail>
                  <MobileCardDetail label="Дати">
                    {formatDate(inquiry.checkin)} — {formatDate(inquiry.checkout)}
                  </MobileCardDetail>
                  <MobileCardDetail label="Гості">
                    {inquiry.adults} дор. · {inquiry.children} діт.
                  </MobileCardDetail>
                  <MobileCardDetail label="Розміщення">
                    {assignedUnitName(inquiry) ?? inquiry.requestedAccommodationName ?? inquiry.categoryName ?? 'Не обрано'}
                  </MobileCardDetail>
                  <MobileCardDetail label="Готовність">{inquiryReadinessLabel[inquiry.guestReadiness ?? 'UNKNOWN']}</MobileCardDetail>
                  <MobileCardDetail label="Сума">{inquiry.quotedTotalPrice ? formatMoneyAmount(inquiry.quotedTotalPrice) : '—'}</MobileCardDetail>
                </MobileCardDetails>
              </MobileCard>
            ))}
          </MobileList>
        </>
      ) : null}
      {query.data ? (
        <Pagination
          page={query.data.pagination.page}
          pageSize={query.data.pagination.pageSize}
          total={query.data.pagination.total}
          onPageChange={(next) => {
            const params = new URLSearchParams(searchParams)
            params.set('page', String(next))
            setSearchParams(params)
          }}
        />
      ) : null}
    </div>
  )
}

function processingTone(processing: InquiryProcessing) {
  if (processing === 'REQUIRES_REVIEW') return 'warning' as const
  if (processing === 'CONVERTED') return 'confirmed' as const
  if (processing === 'CLOSED') return 'neutral' as const
  return 'pending' as const
}

function FilterButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`min-h-11 rounded-md border px-3 text-sm ${active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-surface'}`}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
