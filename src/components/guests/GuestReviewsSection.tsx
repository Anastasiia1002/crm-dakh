import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { QueryErrorState, PageSkeleton } from '@/components/ui/page-status'
import { EmptyState, SectionHeading } from '@/components/ui/states'
import { useAuth } from '@/hooks/useAuth'
import { useGuestReviews } from '@/hooks/useReviews'
import { formatDateTimeKyiv } from '@/lib/format'
import { hasPermission } from '@/lib/permissions'
import {
  CHANNEL_LABELS,
  INVITATION_STATUS_LABELS,
  ORIGIN_LABELS,
  REVIEW_TYPE_LABELS,
  SCHEDULING_ORIGIN_LABELS,
  criterionLabel,
  type GuestReviewHistory,
  type GuestReviewItem,
} from '@/lib/reviews'
import { PublicationBadge } from '@/pages/reviews/ReviewsListPage'

export function GuestReviewsSection({ guestId, history }: { guestId: string; history?: GuestReviewHistory }) {
  const { user } = useAuth()
  const canRead = hasPermission(user, 'reviews.read')
  const canReadInvitations = hasPermission(user, 'reviews.invitations.read') || Boolean(history)
  const query = useGuestReviews(guestId, canRead && !history)
  const data = history ?? query.data
  if (!canRead && !history) return null

  return (
    <section className="space-y-4">
      <SectionHeading
        title="Відгуки"
        action={
          <Button asChild variant="outline" size="sm">
            <Link to={`/admin/reviews/all?guestId=${encodeURIComponent(guestId)}`}>Усі відгуки гостя</Link>
          </Button>
        }
      />
      <p className="text-sm text-muted-foreground">
        {data?.guestDisplayName ? `${data.guestDisplayName}. ` : ''}
        Відповідь і запрошення показуються лише тоді, коли сервер їх повернув. Контакти гостя тут не виводяться.
      </p>
      {!history && query.isLoading ? <PageSkeleton label="Завантаження відгуків гостя…" /> : null}
      {!history && query.isError ? <QueryErrorState error={query.error} onRetry={() => void query.refetch()} /> : null}
      {data && data.items.length === 0 ? <EmptyState>Відгуків цього гостя немає.</EmptyState> : null}
      <ul className="divide-y divide-border rounded-md border border-border bg-surface">
        {data?.items.map((review) => (
          <li key={review.id} className="space-y-2 px-4 py-3 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <Link className="font-medium underline-offset-4 hover:underline" to={`/admin/reviews/all/${review.id}`}>
                  {REVIEW_TYPE_LABELS[review.reviewType]}
                </Link>
                <p className="text-muted-foreground">
                  {review.overallRating ?? '—'} ({review.scaleMin}–{review.scaleMax}) · {ORIGIN_LABELS[review.origin]}
                  {review.sourceCreatedAt ? ` · ${formatDateTimeKyiv(review.sourceCreatedAt)}` : ''}
                </p>
                <p className="text-muted-foreground">{relatedLabel(review)}</p>
              </div>
              <PublicationBadge status={review.publicationStatus} />
            </div>
            {review.ratings.length > 0 ? (
              <ul className="text-muted-foreground">
                {review.ratings.map((rating) => (
                  <li key={rating.criterion}>
                    {criterionLabel(rating.criterion)}: {rating.value} ({rating.scaleMin}–{rating.scaleMax})
                  </li>
                ))}
              </ul>
            ) : null}
            {review.replyKnown ? (
              <p>{review.replyText?.trim() ? `Відповідь: ${review.replyText}` : 'Відповіді адміністратора немає.'}</p>
            ) : null}
          </li>
        ))}
      </ul>
      {data?.bookings ? <RelatedList title="Бронювання готелю" rows={data.bookings.map((row) => ({ id: row.id, text: `${row.status}${row.checkIn ? ` · ${formatDateTimeKyiv(row.checkIn)}` : ''}`, href: `/admin/bookings/${row.id}` }))} /> : null}
      {data?.restaurantOrders ? <RelatedList title="Замовлення ресторану" rows={data.restaurantOrders.map((row) => ({ id: row.id, text: `${row.reference ?? row.id} · ${row.status}` }))} /> : null}
      {data?.restaurantReservations ? <RelatedList title="Резерви ресторану" rows={data.restaurantReservations.map((row) => ({ id: row.id, text: `${row.reference ?? row.id} · ${row.status}` }))} /> : null}
      {canReadInvitations && data?.invitationsVisible === false ? <p className="text-sm text-muted-foreground">Недостатньо прав, щоб переглянути запрошення цього гостя.</p> : null}
      {canReadInvitations && data?.invitationsVisible && data.invitations ? (
        <div className="space-y-2">
          <h3 className="font-medium">Запрошення</h3>
          {data.invitations.length === 0 ? <p className="text-sm text-muted-foreground">Запрошень немає.</p> : null}
          <ul className="space-y-2 text-sm">
            {data.invitations.map((item) => (
              <li key={item.id} className="rounded-md border border-border px-3 py-2">
                <p>
                  {INVITATION_STATUS_LABELS[item.status]} · {item.schedulingOrigin ? SCHEDULING_ORIGIN_LABELS[item.schedulingOrigin] : 'Походження невідоме'}
                  {item.channel ? ` · ${CHANNEL_LABELS[item.channel] ?? item.channel}` : ''}
                </p>
                <p className="text-muted-foreground">Заплановано {item.scheduledForKyiv}{item.sentAt ? ` · надіслано ${formatDateTimeKyiv(item.sentAt)}` : ''}</p>
                {item.failureReason ? <p>Причина: {item.failureReason}</p> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  )
}

function relatedLabel(review: GuestReviewItem) {
  if (review.transaction?.reference) return `${review.transaction.reference}${review.transaction.status ? ` · ${review.transaction.status}` : ''}`
  if (review.bookingId) return 'Бронювання готелю'
  if (review.restaurantOrderId) return 'Замовлення ресторану'
  return 'Без операції'
}

function RelatedList({ title, rows }: { title: string; rows: { id: string; text: string; href?: string }[] }) {
  return (
    <div className="space-y-1 text-sm">
      <h3 className="font-medium">{title}</h3>
      {rows.length === 0 ? <p className="text-muted-foreground">Немає.</p> : null}
      <ul>
        {rows.map((row) => (
          <li key={row.id}>
            {row.href ? <Link className="underline-offset-4 hover:underline" to={row.href}>{row.text}</Link> : row.text}
          </li>
        ))}
      </ul>
    </div>
  )
}
