import { PageHeader } from '@/components/ui/page-header'
import { PageSkeleton, QueryErrorState } from '@/components/ui/page-status'
import { EmptyState, SectionHeading } from '@/components/ui/states'
import { useAuth } from '@/hooks/useAuth'
import { useReviewAnalytics, useReviewCatalogTotal } from '@/hooks/useReviews'
import { hasPermission } from '@/lib/permissions'
import { REVIEW_ANALYTICS_CAP, analyticsIsEmpty, criterionLabel, type AnalyticsBucket, type ReviewAnalytics } from '@/lib/reviews'
import { ReviewDenied } from '@/pages/reviews/ReviewsLayout'

export function ReviewsOverviewPage({ analytics, total }: { analytics?: ReviewAnalytics; total?: number } = {}) {
  const { user } = useAuth()
  const canRead = hasPermission(user, 'reviews.read')
  const query = useReviewAnalytics(canRead && !analytics)
  const catalog = useReviewCatalogTotal(canRead && !analytics)
  const data = analytics ?? query.data
  const catalogTotal = total ?? catalog.data?.pagination.total

  if (!analytics && !canRead) return <ReviewDenied>Недостатньо прав, щоб переглянути огляд відгуків.</ReviewDenied>

  return (
    <div className="space-y-6">
      <PageHeader
        title="Огляд"
        description="Окремі шкали: готель 1–10, внутрішні відгуки ресторану 1–5, відгуки Choice 0–5. Спільне середнє не рахується."
      />
      <p className="max-w-3xl text-sm text-muted-foreground">
        Розрахунок бере не більше {REVIEW_ANALYTICS_CAP.toLocaleString('uk-UA')} відгуків.
        {catalogTotal !== undefined && catalogTotal > REVIEW_ANALYTICS_CAP
          ? ' У каталозі більше, тож показані цифри неповні.'
          : ''}
      </p>
      {!analytics && query.isLoading ? <PageSkeleton label="Завантаження огляду…" /> : null}
      {!analytics && query.isError ? <QueryErrorState error={query.error} onRetry={() => void query.refetch()} /> : null}
      {data && analyticsIsEmpty(data) ? <EmptyState>Відгуків ще немає.</EmptyState> : null}
      {data && !analyticsIsEmpty(data) ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Bucket title="Готель" bucket={data.hotel} />
          <Bucket title="Ресторан, внутрішні" bucket={data.restaurantInternal} />
          <Bucket title="Ресторан, Choice" bucket={data.restaurantChoice} />
        </div>
      ) : null}
    </div>
  )
}

function Bucket({ title, bucket }: { title: string; bucket: AnalyticsBucket }) {
  const criteria = Object.entries(bucket.criteria)
  return (
    <section className="rounded-md border border-border bg-surface px-4 py-4">
      <SectionHeading title={title} />
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Шкала</dt>
          <dd>{bucket.scaleLabel}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">У вибірці</dt>
          <dd>{bucket.count}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Опубліковано</dt>
          <dd>{bucket.publishedCount}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Середня оцінка</dt>
          <dd>{bucket.averageOverall ?? '—'}</dd>
        </div>
      </dl>
      {criteria.length > 0 ? (
        <ul className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
          {criteria.map(([criterion, entry]) => (
            <li key={criterion} className="flex justify-between gap-3">
              <span>{criterionLabel(criterion)}</span>
              <span>
                {entry.average ?? '—'} <span className="text-muted-foreground">({entry.count})</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">Критеріїв у цій вибірці немає.</p>
      )}
    </section>
  )
}
