import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { PageHeader } from '@/components/ui/page-header'
import { PageSkeleton, QueryErrorState } from '@/components/ui/page-status'
import { EmptyState } from '@/components/ui/states'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/hooks/useAuth'
import { useModerateReview, useReplyToReview, useReviewDetail } from '@/hooks/useReviews'
import { formatDateTimeKyiv } from '@/lib/format'
import { hasPermission } from '@/lib/permissions'
import {
  CHANNEL_LABELS,
  CUSTOMER_ORIGIN_LABELS,
  ORIGIN_LABELS,
  REVIEW_TYPE_LABELS,
  TRANSACTION_SOURCE_LABELS,
  criterionLabel,
  type PublicationStatus,
  type ReviewDetail,
} from '@/lib/reviews'
import { ReviewDenied } from '@/pages/reviews/ReviewsLayout'
import { PublicationBadge } from '@/pages/reviews/ReviewsListPage'

const ACTIONS: { status: Exclude<PublicationStatus, 'PENDING'>; label: string; confirm: string }[] = [
  { status: 'PUBLISHED', label: 'Опублікувати', confirm: 'Відгук стане видимим на сайті після підтвердження сервера.' },
  { status: 'HIDDEN', label: 'Приховати', confirm: 'Відгук зникне з публічної сторінки після підтвердження сервера.' },
  { status: 'REJECTED', label: 'Відхилити', confirm: 'Відгук буде позначено як відхилений після підтвердження сервера.' },
]

export function ReviewDetailPage({ review }: { review?: ReviewDetail } = {}) {
  const { user } = useAuth()
  const canRead = hasPermission(user, 'reviews.read')
  const canModerate = hasPermission(user, 'reviews.moderate')
  const { id = '' } = useParams()
  const query = useReviewDetail(id, canRead && !review)
  const data = review ?? query.data

  if (!review && !canRead) return <ReviewDenied>Недостатньо прав, щоб переглянути відгук.</ReviewDenied>

  return (
    <div className="max-w-3xl space-y-6">
      <Link to="/admin/reviews/all" className="text-sm text-muted-foreground hover:text-foreground">
        ← Усі відгуки
      </Link>
      {!review && query.isLoading ? <PageSkeleton label="Завантаження відгуку…" /> : null}
      {!review && query.isError ? <QueryErrorState error={query.error} onRetry={() => void query.refetch()} /> : null}
      {data ? <ReviewBody review={data} canModerate={canModerate || Boolean(review)} allowSubmit={!review} /> : null}
    </div>
  )
}

function ReviewBody({ review, canModerate, allowSubmit }: { review: ReviewDetail; canModerate: boolean; allowSubmit: boolean }) {
  const moderate = useModerateReview(review.id)
  const reply = useReplyToReview(review.id)
  const [note, setNote] = useState('')
  const [text, setText] = useState(review.replyText ?? '')
  const [action, setAction] = useState<(typeof ACTIONS)[number] | null>(null)

  return (
    <>
      <PageHeader
        title={REVIEW_TYPE_LABELS[review.reviewType]}
        description={`${rating(review)} · ${ORIGIN_LABELS[review.origin]}`}
        actions={<PublicationBadge status={review.publicationStatus} />}
      />
      <p className="text-sm text-muted-foreground">Токен запрошення і контакти гостя на картці не показуються.</p>
      <section className="space-y-3 text-sm">
        <p className="whitespace-pre-wrap">{review.body?.trim() ? review.body : 'Текст відгуку порожній.'}</p>
        <dl className="grid gap-3 sm:grid-cols-2">
          <Fact label="Походження відгуку" value={ORIGIN_LABELS[review.origin]} />
          <Fact label="Джерело операції" value={TRANSACTION_SOURCE_LABELS[review.transactionSource]} />
          <Fact label="Походження гостя" value={CUSTOMER_ORIGIN_LABELS[review.customerOrigin]} />
          <Fact label="Дата" value={review.sourceCreatedAt ? formatDateTimeKyiv(review.sourceCreatedAt) : '—'} />
          <Fact label="Гість" value={guestFact(review)} />
          <Fact label="Операція" value={transaction(review)} />
          {review.invitationChannel ? <Fact label="Канал запрошення" value={CHANNEL_LABELS[review.invitationChannel] ?? review.invitationChannel} /> : null}
          {review.publishedAt ? <Fact label="Опубліковано" value={formatDateTimeKyiv(review.publishedAt)} /> : null}
          {review.repliedAt ? <Fact label="Час відповіді" value={formatDateTimeKyiv(review.repliedAt)} /> : null}
        </dl>
      </section>
      <section className="space-y-2">
        <h2 className="font-serif text-xl">Критерії</h2>
        {review.ratings.length === 0 ? <EmptyState>Окремих критеріїв немає.</EmptyState> : null}
        <ul className="space-y-2 text-sm">
          {review.ratings.map((item) => (
            <li key={item.criterion} className="flex justify-between gap-3">
              <span>{criterionLabel(item.criterion)}</span>
              <span>
                {item.value} ({item.scaleMin}–{item.scaleMax})
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-3">
        <h2 className="font-serif text-xl">Відповідь адміністратора</h2>
        {review.replyText ? <p className="whitespace-pre-wrap text-sm">{review.replyText}</p> : <p className="text-sm text-muted-foreground">Відповіді ще немає.</p>}
        {canModerate ? (
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault()
              if (!allowSubmit) return
              const next = text.trim()
              if (next.length < 1 || next.length > 4000) return
              reply.mutate(next)
            }}
          >
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Відповідь гостю</span>
              <Textarea value={text} maxLength={4000} onChange={(event) => setText(event.target.value)} />
            </label>
            <Button type="submit" disabled={!allowSubmit || reply.isPending || text.trim().length < 1} loading={reply.isPending}>
              {review.replyText ? 'Оновити відповідь' : 'Додати відповідь'}
            </Button>
          </form>
        ) : (
          <p className="text-sm text-muted-foreground">Змінювати публікацію і відповідь може користувач із правом модерації.</p>
        )}
      </section>
      {canModerate ? (
        <section className="space-y-3">
          <h2 className="font-serif text-xl">Модерація</h2>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Внутрішня примітка</span>
            <Textarea value={note} maxLength={1000} placeholder="Внутрішня примітка, за бажанням" onChange={(event) => setNote(event.target.value)} />
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            {ACTIONS.map((item) => (
              <Button key={item.status} type="button" variant={item.status === 'REJECTED' ? 'destructive' : 'outline'} onClick={() => setAction(item)}>
                {item.label}
              </Button>
            ))}
          </div>
        </section>
      ) : null}
      <ConfirmDialog
        open={action !== null}
        title={action?.label ?? ''}
        description={action?.confirm ?? ''}
        confirmLabel={action?.label ?? 'Підтвердити'}
        destructive={action?.status === 'REJECTED'}
        pending={moderate.isPending}
        onOpenChange={(open) => {
          if (!open && !moderate.isPending) setAction(null)
        }}
        onConfirm={() => {
          if (!action) return
          if (!allowSubmit) {
            setAction(null)
            return
          }
          moderate.mutate(
            { publicationStatus: action.status, note },
            { onSuccess: () => setAction(null) },
          )
        }}
      />
    </>
  )
}

function rating(review: ReviewDetail) {
  return `${review.overallRating ?? '—'} (${review.scaleMin}–${review.scaleMax})`
}

function guestFact(review: ReviewDetail) {
  if (!review.guestId) return 'Не прив’язано'
  return (
    <Link className="underline-offset-4 hover:underline" to={`/admin/guests/${review.guestId}`}>
      {review.guestDisplayName ?? 'Картка гостя'}
    </Link>
  )
}

function transaction(review: ReviewDetail) {
  const reference = review.transaction?.reference
  const status = review.transaction?.status
  const detail = [reference, status].filter(Boolean).join(' · ')
  if (review.bookingId) {
    return (
      <span>
        {detail ? <span className="mr-2">{detail}</span> : null}
        <Link className="underline-offset-4 hover:underline" to={`/admin/bookings/${review.bookingId}`}>
          Бронювання
        </Link>
      </span>
    )
  }
  if (detail) return detail
  if (review.restaurantOrderId) return 'Замовлення ресторану'
  return '—'
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}
