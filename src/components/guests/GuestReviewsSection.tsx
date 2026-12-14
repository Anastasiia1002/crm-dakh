import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { QueryErrorState, PageSkeleton } from '@/components/ui/page-status'
import { EmptyState, SectionHeading } from '@/components/ui/states'
import { useAuth } from '@/hooks/useAuth'
import { useGuestReviews } from '@/hooks/useReviews'
import { formatDateTimeKyiv } from '@/lib/format'
import { hasPermission } from '@/lib/permissions'
import { ORIGIN_LABELS, REVIEW_TYPE_LABELS, type ReviewListItem } from '@/lib/reviews'
import { PublicationBadge } from '@/pages/reviews/ReviewsListPage'

export function GuestReviewsSection({ guestId, items }: { guestId: string; items?: ReviewListItem[] }) {
  const { user } = useAuth()
  const canRead = hasPermission(user, 'reviews.read')
  const query = useGuestReviews(guestId, canRead && !items)
  const reviews = items ?? query.data?.items
  if (!canRead && !items) return null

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
        Історія містить оцінки і статус публікації. Текст відповіді та запрошення цей запит не повертає.
      </p>
      {!items && query.isLoading ? <PageSkeleton label="Завантаження відгуків гостя…" /> : null}
      {!items && query.isError ? <QueryErrorState error={query.error} onRetry={() => void query.refetch()} /> : null}
      {reviews && reviews.length === 0 ? <EmptyState>Відгуків цього гостя немає.</EmptyState> : null}
      <ul className="divide-y divide-border rounded-md border border-border bg-surface">
        {reviews?.map((review) => (
          <li key={review.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3 text-sm">
            <div>
              <Link className="font-medium underline-offset-4 hover:underline" to={`/admin/reviews/all/${review.id}`}>
                {REVIEW_TYPE_LABELS[review.reviewType]}
              </Link>
              <p className="text-muted-foreground">
                {review.overallRating ?? '—'} ({review.scaleMin}–{review.scaleMax}) · {ORIGIN_LABELS[review.origin]}
                {review.sourceCreatedAt ? ` · ${formatDateTimeKyiv(review.sourceCreatedAt)}` : ''}
              </p>
              <p className="text-muted-foreground">
                {review.bookingId ? 'Бронювання готелю' : review.restaurantOrderId ? 'Замовлення ресторану' : 'Без операції'}
              </p>
            </div>
            <PublicationBadge status={review.publicationStatus} />
          </li>
        ))}
      </ul>
    </section>
  )
}
