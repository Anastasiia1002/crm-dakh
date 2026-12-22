import { useEffect, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { DateRangePicker } from '@/components/dates/DateRangePicker'
import { Badge } from '@/components/ui/badge'
import { PageHeader } from '@/components/ui/page-header'
import { Pagination } from '@/components/ui/pagination'
import { PageSkeleton, QueryErrorState } from '@/components/ui/page-status'
import { EmptyState } from '@/components/ui/states'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/hooks/useAuth'
import { useReviewList } from '@/hooks/useReviews'
import { formatDateTimeKyiv } from '@/lib/format'
import { hasPermission } from '@/lib/permissions'
import {
  CHANNEL_LABELS,
  CUSTOMER_ORIGIN_LABELS,
  ORIGIN_LABELS,
  PUBLICATION_LABELS,
  REVIEW_SEARCH_MAX_LENGTH,
  REVIEW_TYPE_LABELS,
  TRANSACTION_SOURCE_LABELS,
  reviewSearchParam,
  type PublicationStatus,
  type ReviewListFilters,
  type ReviewListItem,
  type ReviewListPage,
} from '@/lib/reviews'
import { ReviewDenied } from '@/pages/reviews/ReviewsLayout'

const PAGE_SIZE = 20

export function ReviewsListPage({ page }: { page?: ReviewListPage } = {}) {
  const { user } = useAuth()
  const canRead = hasPermission(user, 'reviews.read')
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = filtersFrom(searchParams)
  const [searchEnabled, setSearchEnabled] = useState(Boolean(page?.supportsSearch))
  const [draft, setDraft] = useState(filters.search ?? '')
  const preparedSearch = reviewSearchParam(draft)
  const requested = {
    ...filters,
    search: searchEnabled ? (preparedSearch.error ? filters.search : preparedSearch.search) : undefined,
  }
  const query = useReviewList(requested, canRead && !page)
  const data = page ? filterFixture(page, requested.search) : query.data
  const enriched = Boolean(data?.supportsSearch || searchEnabled)

  useEffect(() => {
    if (data?.supportsSearch) setSearchEnabled(true)
  }, [data?.supportsSearch])

  useEffect(() => {
    if (!searchEnabled || preparedSearch.error) return
    if ((preparedSearch.search ?? '') === (filters.search ?? '')) return
    const handle = window.setTimeout(() => update({ search: preparedSearch.search }), 300)
    return () => window.clearTimeout(handle)
  }, [draft, searchEnabled, preparedSearch.search, preparedSearch.error, filters.search])

  if (!page && !canRead) return <ReviewDenied>Недостатньо прав, щоб переглянути відгуки.</ReviewDenied>

  function update(next: Partial<ReviewListFilters>) {
    const params = new URLSearchParams(searchParams)
    for (const [key, value] of Object.entries(next)) {
      if (value === undefined || value === '') params.delete(key)
      else params.set(key, String(value))
    }
    if (!('page' in next)) params.delete('page')
    setSearchParams(params)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Усі відгуки"
        description={`Пошук з’являється, коли сервер повертає розширений список. Він шукає ім’я гостя, текст відгуку і номер замовлення або резерву ресторану, до ${REVIEW_SEARCH_MAX_LENGTH} символів. Токени запрошень не шукає.`}
      />
      {enriched ? (
        <TextFilter
          label="Пошук"
          value={draft}
          onChange={setDraft}
          placeholder="Ім’я, текст або номер операції"
        />
      ) : null}
      {preparedSearch.error && enriched ? <p className="text-sm text-destructive">{preparedSearch.error}</p> : null}
      {data && !enriched && data.items.length > 0 ? (
        <p className="text-sm text-muted-foreground">Цей список не містить полів для пошуку на сервері.</p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Filter label="Тип" value={filters.reviewType ?? ''} onChange={(value) => update({ reviewType: member(value, REVIEW_TYPE_LABELS) })}>
          <option value="">Усі</option>
          {options(REVIEW_TYPE_LABELS)}
        </Filter>
        <Filter label="Походження відгуку" value={filters.origin ?? ''} onChange={(value) => update({ origin: member(value, ORIGIN_LABELS) })}>
          <option value="">Усі</option>
          {options(ORIGIN_LABELS)}
        </Filter>
        <Filter
          label="Джерело операції"
          value={filters.transactionSource ?? ''}
          onChange={(value) => update({ transactionSource: member(value, TRANSACTION_SOURCE_LABELS) })}
        >
          <option value="">Усі</option>
          {options(TRANSACTION_SOURCE_LABELS)}
        </Filter>
        <Filter
          label="Публікація"
          value={filters.publicationStatus ?? ''}
          onChange={(value) => update({ publicationStatus: member(value, PUBLICATION_LABELS) })}
        >
          <option value="">Усі</option>
          {options(PUBLICATION_LABELS)}
        </Filter>
        <TextFilter label="Оцінка від" value={filters.minRating === undefined ? '' : String(filters.minRating)} onChange={(value) => update({ minRating: numberParam(value) })} />
        <TextFilter label="Оцінка до" value={filters.maxRating === undefined ? '' : String(filters.maxRating)} onChange={(value) => update({ maxRating: numberParam(value) })} />
        <label className="space-y-1 text-xs text-muted-foreground">
          <span>Від дати</span>
          <DateRangePicker
            mode="single"
            start={filters.from ?? ''}
            allowPast
            allowClear
            placeholder="Оберіть дату"
            onChange={({ start }) => update({ from: start || undefined })}
          />
        </label>
        <label className="space-y-1 text-xs text-muted-foreground">
          <span>До дати</span>
          <DateRangePicker
            mode="single"
            start={filters.to ?? ''}
            allowPast
            allowClear
            placeholder="Оберіть дату"
            onChange={({ start }) => update({ to: start || undefined })}
          />
        </label>
        <TextFilter label="Ідентифікатор гостя" value={filters.guestId ?? ''} onChange={(value) => update({ guestId: value.trim() || undefined })} />
      </div>
      {!page && query.isLoading ? <PageSkeleton label="Завантаження відгуків…" /> : null}
      {!page && query.isError ? <QueryErrorState error={query.error} onRetry={() => void query.refetch()} /> : null}
      {data && data.items.length === 0 ? <EmptyState>За цими фільтрами відгуків немає.</EmptyState> : null}
      {data && data.items.length > 0 ? (
        <>
          <div className="space-y-3 md:hidden">
            {data.items.map((item) => (
              <article key={item.id} className="rounded-md border border-border bg-surface px-3 py-3 text-sm">
                <ReviewSummary item={item} enriched={enriched} />
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Гість</TableHead>
                  <TableHead>Тип</TableHead>
                  <TableHead>Оцінка</TableHead>
                  {enriched ? <TableHead>Текст</TableHead> : null}
                  <TableHead>Публікація</TableHead>
                  {enriched ? <TableHead>Відповідь</TableHead> : null}
                  <TableHead>Походження</TableHead>
                  <TableHead>Операція</TableHead>
                  {enriched ? <TableHead>Канал</TableHead> : null}
                  <TableHead>Дата</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{guestCell(item, enriched)}</TableCell>
                    <TableCell>{REVIEW_TYPE_LABELS[item.reviewType]}</TableCell>
                    <TableCell>{ratingLabel(item)}</TableCell>
                    {enriched ? <TableCell className="max-w-xs whitespace-normal">{item.commentExcerpt ?? '—'}</TableCell> : null}
                    <TableCell>
                      <PublicationBadge status={item.publicationStatus} />
                    </TableCell>
                    {enriched ? <TableCell>{replyLabel(item.hasAdministratorReply)}</TableCell> : null}
                    <TableCell>
                      <div>{ORIGIN_LABELS[item.origin]}</div>
                      <div className="text-xs text-muted-foreground">Походження гостя: {CUSTOMER_ORIGIN_LABELS[item.customerOrigin]}</div>
                    </TableCell>
                    <TableCell>{transactionCell(item)}</TableCell>
                    {enriched ? <TableCell>{channelLabel(item.invitationChannel)}</TableCell> : null}
                    <TableCell>{item.sourceCreatedAt ? formatDateTimeKyiv(item.sourceCreatedAt) : '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pagination
            page={data.pagination.page}
            pageSize={data.pagination.pageSize}
            total={data.pagination.total}
            onPageChange={(next) => update({ page: next })}
          />
        </>
      ) : null}
    </div>
  )
}

function ReviewSummary({ item, enriched }: { item: ReviewListItem; enriched: boolean }) {
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <Link className="font-medium underline-offset-4 hover:underline" to={`/admin/reviews/all/${item.id}`}>
          {REVIEW_TYPE_LABELS[item.reviewType]}
        </Link>
        <PublicationBadge status={item.publicationStatus} />
      </div>
      <p>{ratingLabel(item)}</p>
      <p className="text-muted-foreground">
        {ORIGIN_LABELS[item.origin]} · походження гостя: {CUSTOMER_ORIGIN_LABELS[item.customerOrigin]} · {TRANSACTION_SOURCE_LABELS[item.transactionSource]}
      </p>
      <p>{guestCell(item, enriched)}</p>
      {enriched && item.commentExcerpt ? <p>{item.commentExcerpt}</p> : null}
      {enriched ? <p className="text-muted-foreground">{replyLabel(item.hasAdministratorReply)} · канал: {channelLabel(item.invitationChannel)}</p> : null}
      {enriched ? <div>{transactionCell(item)}</div> : null}
    </div>
  )
}

function guestCell(item: ReviewListItem, enriched: boolean) {
  if (!item.guestId) return 'Гостя не прив’язано'
  const label = enriched && item.guestDisplayName ? item.guestDisplayName : 'Картка гостя'
  return (
    <Link className="underline-offset-4 hover:underline" to={`/admin/guests/${item.guestId}`}>
      {label}
    </Link>
  )
}

function transactionCell(item: ReviewListItem) {
  const source = TRANSACTION_SOURCE_LABELS[item.transactionSource]
  const summary = item.transaction
  const bookingId = summary?.kind === 'HOTEL_BOOKING' ? summary.id : item.bookingId
  const reference = summary?.reference
  const status = summary?.status
  return (
    <span className="block">
      {source}
      {reference ? <span className="mt-1 block">{reference}</span> : null}
      {status ? <span className="mt-1 block text-xs text-muted-foreground">{status}</span> : null}
      {bookingId ? (
        <Link className="mt-1 block underline-offset-4 hover:underline" to={`/admin/bookings/${bookingId}`}>
          Бронювання
        </Link>
      ) : null}
    </span>
  )
}

function replyLabel(value: boolean | null) {
  if (value === null) return 'Відповідь невідома'
  return value ? 'Є відповідь' : 'Відповіді немає'
}

function channelLabel(value: string | null) {
  if (!value) return '—'
  return CHANNEL_LABELS[value] ?? value
}

function ratingLabel(item: ReviewListItem) {
  const value = item.overallRating ?? '—'
  return `${value} (${item.scaleMin}–${item.scaleMax})`
}

export function PublicationBadge({ status }: { status: PublicationStatus }) {
  const tone = status === 'PUBLISHED' ? 'success' : status === 'PENDING' ? 'pending' : status === 'REJECTED' ? 'cancelled' : 'neutral'
  return <Badge tone={tone}>{PUBLICATION_LABELS[status]}</Badge>
}

function Filter({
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
      <select
        className="h-11 w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </select>
    </label>
  )
}

function TextFilter({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  placeholder?: string
}) {
  return (
    <label className="space-y-1 text-xs text-muted-foreground">
      <span>{label}</span>
      <input
        type={type}
        placeholder={placeholder}
        className="h-11 w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}

function options(labels: Record<string, string>) {
  return Object.entries(labels).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ))
}

function member<T extends string>(value: string, labels: Record<T, string>): T | undefined {
  return value in labels ? (value as T) : undefined
}

function filterFixture(page: ReviewListPage, search: string | undefined): ReviewListPage {
  if (!search) return page
  const needle = search.toLocaleLowerCase('uk')
  const items = page.items.filter((item) =>
    [item.guestDisplayName, item.commentExcerpt, item.transaction?.reference]
      .filter((value): value is string => Boolean(value))
      .some((value) => value.toLocaleLowerCase('uk').includes(needle)),
  )
  return { ...page, items, pagination: { ...page.pagination, total: items.length, totalPages: 1 } }
}

function filtersFrom(params: URLSearchParams): ReviewListFilters {
  const min = numberParam(params.get('minRating'))
  const max = numberParam(params.get('maxRating'))
  return {
    reviewType: member(params.get('reviewType') ?? '', REVIEW_TYPE_LABELS),
    origin: member(params.get('origin') ?? '', ORIGIN_LABELS),
    transactionSource: member(params.get('transactionSource') ?? '', TRANSACTION_SOURCE_LABELS),
    publicationStatus: member(params.get('publicationStatus') ?? '', PUBLICATION_LABELS),
    minRating: min,
    maxRating: max,
    from: params.get('from') || undefined,
    to: params.get('to') || undefined,
    guestId: params.get('guestId') || undefined,
    search: params.get('search') || undefined,
    page: Math.max(1, Number(params.get('page')) || 1),
    pageSize: PAGE_SIZE,
  }
}

function numberParam(value: string | null) {
  if (!value || !/^\d+$/.test(value)) return undefined
  return Number(value)
}
