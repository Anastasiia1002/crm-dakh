import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { DateRangePicker } from '@/components/dates/DateRangePicker'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input } from '@/components/ui/input'
import { MobileCard, MobileCardBadges, MobileCardHeader, MobileList } from '@/components/ui/mobile-list'
import { PageHeader } from '@/components/ui/page-header'
import { Pagination } from '@/components/ui/pagination'
import { PageSkeleton, QueryErrorState } from '@/components/ui/page-status'
import { EmptyState } from '@/components/ui/states'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/hooks/useAuth'
import { useReviewSettings } from '@/hooks/useReviewSettings'
import { useCancelInvitation, useResendInvitation, useReviewInvitations } from '@/hooks/useReviews'
import { adminBookingRef } from '@/lib/admin-booking-view'
import { formatDateTimeKyiv } from '@/lib/format'
import { hasPermission } from '@/lib/permissions'
import { hotelReviewAutomationDisabled } from '@/lib/review-settings'
import {
  CHANNEL_LABELS,
  INVITATION_REASON_LABELS,
  INVITATION_STATUS_LABELS,
  REVIEW_TYPE_LABELS,
  REVIEW_SEARCH_MAX_LENGTH,
  invitationCanCancel,
  invitationCanResend,
  invitationHistoryFiltersActive,
  invitationMatchesHistorySearch,
  invitationStatusLabel,
  invitationStayReference,
  kyivScheduledRange,
  reviewSearchParam,
  type InvitationFilters,
  type InvitationItem,
  type InvitationPagination,
  type InvitationStatus,
  type ReviewType,
} from '@/lib/reviews'
import { ReviewDenied } from '@/pages/reviews/ReviewsLayout'

const PAGE_SIZE = 20

export function ReviewInvitationsPage({
  items,
  pagination,
  automationDisabled,
}: {
  items?: InvitationItem[]
  pagination?: InvitationPagination | null
  automationDisabled?: boolean
} = {}) {
  const { user } = useAuth()
  const canRead = hasPermission(user, 'reviews.invitations.read')
  const canReadSettings = hasPermission(user, 'reviews.read')
  const preview = Boolean(items)
  const canManage = hasPermission(user, 'reviews.invitations.manage') || preview
  const allowSubmit = !preview
  const [status, setStatus] = useState<InvitationStatus | ''>('')
  const [reviewType, setReviewType] = useState<ReviewType | ''>('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState('')
  const [searchEnabled, setSearchEnabled] = useState(preview)
  const preparedSearch = reviewSearchParam(draft)
  const range = kyivScheduledRange(from, to)
  const rangeError = range.scheduledFrom && range.scheduledTo && range.scheduledFrom >= range.scheduledTo ? 'Початок має бути раніше за кінець.' : null
  const filters: InvitationFilters = {
    status: status || undefined,
    reviewType: reviewType || undefined,
    scheduledFrom: rangeError ? undefined : range.scheduledFrom,
    scheduledTo: rangeError ? undefined : range.scheduledTo,
    search: searchEnabled && !preparedSearch.error ? search || undefined : undefined,
    page,
    pageSize: PAGE_SIZE,
  }
  const query = useReviewInvitations(filters, canRead && !preview)
  const settingsQuery = useReviewSettings(canReadSettings && !preview)
  const previewRows = preview ? filterInvitations(items ?? [], filters) : null
  const rows = preview
    ? previewRows?.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
    : query.data?.items
  const pageInfo = preview
    ? previewPagination(previewRows?.length ?? 0, page, pagination)
    : query.data?.pagination ?? null
  const filtersActive = invitationHistoryFiltersActive(filters)

  useEffect(() => {
    if (preview || query.data?.supportsSearch) setSearchEnabled(true)
  }, [preview, query.data?.supportsSearch])

  useEffect(() => {
    if (!searchEnabled || preparedSearch.error) return
    if ((preparedSearch.search ?? '') === search) return
    const handle = window.setTimeout(() => {
      setSearch(preparedSearch.search ?? '')
      setPage(1)
    }, 300)
    return () => window.clearTimeout(handle)
  }, [draft, searchEnabled, preparedSearch.search, preparedSearch.error, search])
  const automationOff = preview ? Boolean(automationDisabled) : hotelReviewAutomationDisabled(settingsQuery.data) === true
  const emptyHistory = Boolean(rows && rows.length === 0 && !filtersActive)

  if (!preview && !canRead) return <ReviewDenied>Недостатньо прав, щоб переглянути історію розсилок.</ReviewDenied>

  return (
    <div className="space-y-5">
      <PageHeader
        title="Історія розсилок"
        description="Автоматичні запити відгуків після завершеного проживання. Тут видно, кому і коли лист заплановано та надіслано."
      />
      {automationOff ? (
        <AutomationNotice canOpenSettings={canReadSettings || preview} />
      ) : null}
      {searchEnabled ? (
        <label className="block max-w-md space-y-1 text-xs text-muted-foreground">
          <span>Пошук</span>
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ім’я гостя або номер бронювання"
            maxLength={REVIEW_SEARCH_MAX_LENGTH}
            autoComplete="off"
          />
        </label>
      ) : null}
      {preparedSearch.error && searchEnabled ? <p className="text-sm text-destructive">{preparedSearch.error}</p> : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SelectFilter
          label="Статус"
          value={status}
          onChange={(value) => {
            setStatus(value as InvitationStatus | '')
            setPage(1)
          }}
        >
          <option value="">Усі</option>
          {Object.entries(INVITATION_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectFilter>
        <SelectFilter
          label="Тип"
          value={reviewType}
          onChange={(value) => {
            setReviewType(value as ReviewType | '')
            setPage(1)
          }}
        >
          <option value="">Усі</option>
          {Object.entries(REVIEW_TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectFilter>
        <label className="space-y-1 text-xs text-muted-foreground sm:col-span-2">
          <span>Період</span>
          <DateRangePicker
            start={from}
            end={to}
            allowPast
            allowClear
            placeholder="Оберіть період"
            onChange={({ start, end }) => {
              setFrom(start)
              setTo(end)
              setPage(1)
            }}
          />
        </label>
      </div>
      {rangeError ? <p className="text-sm text-destructive">{rangeError}</p> : null}
      {!preview && query.isLoading ? <PageSkeleton label="Завантаження історії розсилок…" /> : null}
      {!preview && query.isError ? <QueryErrorState error={query.error} onRetry={() => void query.refetch()} /> : null}
      {emptyHistory ? (
        <EmptyState>
          <p>Історія розсилок поки порожня</p>
          {automationOff ? <p className="mt-2">Автоматичні запити відгуків зараз вимкнено.</p> : null}
        </EmptyState>
      ) : null}
      {rows && rows.length === 0 && filtersActive ? <EmptyState>За цими фільтрами розсилок немає.</EmptyState> : null}
      {rows && rows.length > 0 ? (
        <>
          <MobileList className="md:block lg:hidden">
            {rows.map((item) => (
              <MobileCard key={item.id}>
                <HistoryCard item={item} canManage={canManage} allowSubmit={allowSubmit} />
              </MobileCard>
            ))}
          </MobileList>
          <div className="hidden lg:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Гість</TableHead>
                  <TableHead>Бронювання</TableHead>
                  <TableHead>Тип</TableHead>
                  <TableHead>Заплановано</TableHead>
                  <TableHead>Надіслано</TableHead>
                  <TableHead>Канал</TableHead>
                  <TableHead>Статус</TableHead>
                  {canManage ? <TableHead>Дії</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{guestCell(item)}</TableCell>
                    <TableCell>{stayCell(item)}</TableCell>
                    <TableCell>{REVIEW_TYPE_LABELS[item.reviewType]}</TableCell>
                    <TableCell>{formatDateTimeKyiv(item.scheduledFor)}</TableCell>
                    <TableCell>{item.sentAt ? formatDateTimeKyiv(item.sentAt) : '—'}</TableCell>
                    <TableCell>{channelLabel(item.channel)}</TableCell>
                    <TableCell>
                      <StatusBadge item={item} />
                      <StatusNote item={item} />
                    </TableCell>
                    {canManage ? (
                      <TableCell>
                        <HistoryActions item={item} allowSubmit={allowSubmit} />
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      ) : null}
      {pageInfo?.truncated ? <p className="text-sm text-muted-foreground">Показано не всі записи. Уточніть період або статус.</p> : null}
      {pageInfo ? <Pagination page={pageInfo.page} pageSize={pageInfo.pageSize} total={pageInfo.total} onPageChange={setPage} /> : null}
    </div>
  )
}

function AutomationNotice({ canOpenSettings }: { canOpenSettings: boolean }) {
  return (
    <p className="rounded-md border border-border bg-surface px-4 py-3 text-sm">
      Автоматичні запити відгуків зараз вимкнено.
      {canOpenSettings ? (
        <>
          {' '}
          <Link className="underline-offset-4 hover:underline" to="/admin/reviews/settings">
            Відкрити налаштування відгуків
          </Link>
        </>
      ) : null}
    </p>
  )
}

function HistoryCard({ item, canManage, allowSubmit }: { item: InvitationItem; canManage: boolean; allowSubmit: boolean }) {
  return (
    <div className="space-y-2 text-sm">
      <MobileCardHeader title={guestCell(item)} />
      <MobileCardBadges>
        <StatusBadge item={item} />
      </MobileCardBadges>
      <p className="text-muted-foreground">
        {REVIEW_TYPE_LABELS[item.reviewType]}
        {stayText(item) ? ` · ${stayText(item)}` : ''}
      </p>
      <dl className="grid gap-1">
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Заплановано</dt>
          <dd>{formatDateTimeKyiv(item.scheduledFor)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Надіслано</dt>
          <dd>{item.sentAt ? formatDateTimeKyiv(item.sentAt) : '—'}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Канал</dt>
          <dd>{channelLabel(item.channel)}</dd>
        </div>
      </dl>
      <StatusNote item={item} />
      {item.reviewId ? (
        <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:underline" to={`/admin/reviews/all/${item.reviewId}`}>
          Відкрити відгук
        </Link>
      ) : null}
      {canManage ? <HistoryActions item={item} allowSubmit={allowSubmit} /> : null}
    </div>
  )
}

function HistoryActions({ item, allowSubmit }: { item: InvitationItem; allowSubmit: boolean }) {
  const resend = useResendInvitation()
  const cancel = useCancelInvitation()
  const [confirm, setConfirm] = useState<'resend' | 'cancel' | null>(null)
  const canResend = invitationCanResend(item)
  const canCancel = invitationCanCancel(item)
  const pending = resend.isPending || cancel.isPending

  if (!canResend && !canCancel) return null

  return (
    <div className="flex flex-col gap-2">
      {canResend ? (
        <Button type="button" variant="outline" disabled={pending} onClick={() => setConfirm('resend')}>
          Надіслати знову
        </Button>
      ) : null}
      {canCancel ? (
        <Button type="button" variant="outline" disabled={pending} onClick={() => setConfirm('cancel')}>
          Скасувати
        </Button>
      ) : null}
      <ConfirmDialog
        open={confirm === 'resend'}
        title="Запланувати ще одне надсилання?"
        description="Автоматично це запрошення не повторюється. Якщо лист уже прийнято до відправки, його не можна відкликати."
        confirmLabel="Запланувати"
        pending={resend.isPending}
        onOpenChange={(open) => {
          if (!open && !resend.isPending) setConfirm(null)
        }}
        onConfirm={() => {
          if (!allowSubmit || resend.isPending) {
            if (!allowSubmit) setConfirm(null)
            return
          }
          resend.mutate(item.id, { onSuccess: () => setConfirm(null) })
        }}
      />
      <ConfirmDialog
        open={confirm === 'cancel'}
        title="Скасувати надсилання?"
        description="Скасування змінює статус запису. Лист, який уже прийнято до відправки, відкликати не можна."
        confirmLabel="Скасувати"
        destructive
        pending={cancel.isPending}
        onOpenChange={(open) => {
          if (!open && !cancel.isPending) setConfirm(null)
        }}
        onConfirm={() => {
          if (!allowSubmit || cancel.isPending) {
            if (!allowSubmit) setConfirm(null)
            return
          }
          cancel.mutate(item.id, { onSuccess: () => setConfirm(null) })
        }}
      />
    </div>
  )
}

function StatusBadge({ item }: { item: InvitationItem }) {
  const tone = item.status === 'AMBIGUOUS' || item.status === 'FAILED' ? 'warning' : item.status === 'COMPLETED' && item.reviewId ? 'success' : item.status === 'SENT' ? 'neutral' : 'neutral'
  return <Badge tone={tone}>{invitationStatusLabel(item)}</Badge>
}

function StatusNote({ item }: { item: InvitationItem }) {
  if (item.status === 'COMPLETED' && item.reviewId) {
    return (
      <Link className="mt-1 block underline-offset-4 hover:underline" to={`/admin/reviews/all/${item.reviewId}`}>
        Відкрити відгук
      </Link>
    )
  }
  if (item.skipReason) {
    return <p className="mt-1 text-xs text-muted-foreground">{INVITATION_REASON_LABELS[item.skipReason] ?? 'Надсилання пропущено'}</p>
  }
  if (item.status === 'FAILED') {
    return <p className="mt-1 text-xs text-muted-foreground">Лист не вдалося надіслати.</p>
  }
  if (item.status === 'AMBIGUOUS') {
    return <p className="mt-1 text-xs text-muted-foreground">Автоматично це запрошення не повторюється.</p>
  }
  if (item.status === 'SENT') {
    return <p className="mt-1 text-xs text-muted-foreground">Поштовий сервіс прийняв лист до відправки.</p>
  }
  return null
}

function guestCell(item: InvitationItem) {
  const label = item.guestDisplayName?.trim() || 'Ім’я недоступне'
  if (item.guestId && item.guestDisplayName) {
    return (
      <Link className="underline-offset-4 hover:underline" to={`/admin/guests/${item.guestId}`}>
        {label}
      </Link>
    )
  }
  return label
}

function stayText(item: InvitationItem) {
  const reference = invitationStayReference(item)
  if (item.reviewType === 'RESTAURANT') return reference ? `Замовлення ${reference}` : 'Замовлення ресторану'
  if (item.bookingId) return adminBookingRef(item.bookingId)
  return reference
}

function stayCell(item: InvitationItem) {
  if (item.bookingId) {
    return (
      <Link className="underline-offset-4 hover:underline" to={`/admin/bookings/${item.bookingId}`}>
        {adminBookingRef(item.bookingId)}
      </Link>
    )
  }
  return stayText(item) ?? '—'
}

function channelLabel(value: string | null) {
  if (!value) return '—'
  return CHANNEL_LABELS[value] ?? value
}

function SelectFilter({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}) {
  return (
    <label className="space-y-1 text-xs text-muted-foreground">
      <span>{label}</span>
      <select className="h-11 w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground" value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
    </label>
  )
}

function previewPagination(total: number, page: number, fallback?: InvitationPagination | null): InvitationPagination | null {
  if (!fallback && total === 0) return { page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 0, truncated: false }
  const pageSize = fallback?.pageSize ?? PAGE_SIZE
  return {
    page,
    pageSize,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
    truncated: false,
  }
}

function filterInvitations(items: InvitationItem[], filters: InvitationFilters) {
  return items.filter((item) => {
    if (filters.status && item.status !== filters.status) return false
    if (filters.reviewType && item.reviewType !== filters.reviewType) return false
    if (filters.scheduledFrom && item.scheduledFor < filters.scheduledFrom) return false
    if (filters.scheduledTo && item.scheduledFor >= filters.scheduledTo) return false
    if (filters.search && !invitationMatchesHistorySearch(item, filters.search)) return false
    return true
  })
}
