import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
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
  CUSTOMER_ORIGIN_LABELS,
  ORIGIN_LABELS,
  PUBLICATION_LABELS,
  REVIEW_TYPE_LABELS,
  TRANSACTION_SOURCE_LABELS,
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
  const query = useReviewList(filters, canRead && !page)
  const data = page ?? query.data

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
        description="Список не містить тексту відгуку, імені гостя, відповіді адміністратора і каналу доставки запрошення. Пошуку за текстом на сервері немає."
      />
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
        <TextFilter label="Від дати" value={filters.from ?? ''} onChange={(value) => update({ from: value || undefined })} type="date" />
        <TextFilter label="До дати" value={filters.to ?? ''} onChange={(value) => update({ to: value || undefined })} type="date" />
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
                <ReviewSummary item={item} />
              </article>
            ))}
          </div>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Гість</TableHead>
                  <TableHead>Тип</TableHead>
                  <TableHead>Оцінка</TableHead>
                  <TableHead>Публікація</TableHead>
                  <TableHead>Походження</TableHead>
                  <TableHead>Операція</TableHead>
                  <TableHead>Дата</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{guestCell(item)}</TableCell>
                    <TableCell>{REVIEW_TYPE_LABELS[item.reviewType]}</TableCell>
                    <TableCell>{ratingLabel(item)}</TableCell>
                    <TableCell>
                      <PublicationBadge status={item.publicationStatus} />
                    </TableCell>
                    <TableCell>
                      <div>{ORIGIN_LABELS[item.origin]}</div>
                      <div className="text-xs text-muted-foreground">Походження гостя: {CUSTOMER_ORIGIN_LABELS[item.customerOrigin]}</div>
                    </TableCell>
                    <TableCell>{transactionCell(item)}</TableCell>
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

function ReviewSummary({ item }: { item: ReviewListItem }) {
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
      <p>{guestCell(item)}</p>
    </div>
  )
}

function guestCell(item: ReviewListItem) {
  if (!item.guestId) return 'Гостя не прив’язано'
  return (
    <Link className="underline-offset-4 hover:underline" to={`/admin/guests/${item.guestId}`}>
      Картка гостя
    </Link>
  )
}

function transactionCell(item: ReviewListItem) {
  const source = TRANSACTION_SOURCE_LABELS[item.transactionSource]
  if (item.bookingId) {
    return (
      <span className="block">
        {source}
        <Link className="mt-1 block underline-offset-4 hover:underline" to={`/admin/bookings/${item.bookingId}`}>
          Бронювання
        </Link>
      </span>
    )
  }
  if (item.restaurantOrderId) return source
  return source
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
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
}) {
  return (
    <label className="space-y-1 text-xs text-muted-foreground">
      <span>{label}</span>
      <input
        type={type}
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
    page: Math.max(1, Number(params.get('page')) || 1),
    pageSize: PAGE_SIZE,
  }
}

function numberParam(value: string | null) {
  if (!value || !/^\d+$/.test(value)) return undefined
  return Number(value)
}
