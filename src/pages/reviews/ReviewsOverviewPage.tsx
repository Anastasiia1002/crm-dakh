import type { ReactNode } from 'react'
import { PageHeader } from '@/components/ui/page-header'
import { PageSkeleton, QueryErrorState } from '@/components/ui/page-status'
import { EmptyState, SectionHeading } from '@/components/ui/states'
import { useAuth } from '@/hooks/useAuth'
import { useReviewAnalytics, useReviewCatalogTotal } from '@/hooks/useReviews'
import { hasPermission } from '@/lib/permissions'
import { MonthTrend, ShareBars } from '@/pages/analytics/AnalyticsChartsPanel'
import {
  ORIGIN_LABELS,
  PUBLICATION_LABELS,
  REVIEW_ANALYTICS_CAP,
  TRANSACTION_SOURCE_LABELS,
  analyticsIsEmpty,
  criterionLabel,
  type AnalyticsBucket,
  type AnalyticsScaleSeries,
  type ReviewAnalytics,
} from '@/lib/reviews'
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
      <CoverageNote analytics={data} catalogTotal={catalogTotal} />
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
      {data && !analyticsIsEmpty(data) && data.publicationStatus ? (
        <Breakdowns analytics={data} />
      ) : null}
    </div>
  )
}

function CoverageNote({ analytics, catalogTotal }: { analytics: ReviewAnalytics | undefined; catalogTotal: number | undefined }) {
  const coverage = analytics?.coverage
  if (!coverage) {
    return (
      <p className="max-w-3xl text-sm text-muted-foreground">
        Розрахунок бере не більше {REVIEW_ANALYTICS_CAP.toLocaleString('uk-UA')} відгуків.
        {catalogTotal !== undefined && catalogTotal > REVIEW_ANALYTICS_CAP ? ' У каталозі більше, тож показані цифри неповні.' : ''}
      </p>
    )
  }
  if (coverage.capped || coverage.truncated) {
    const limit = coverage.limit === null ? 'невідомого ліміту' : coverage.limit.toLocaleString('uk-UA')
    return (
      <p className="max-w-3xl text-sm text-muted-foreground">
        Підрахунок неповний: враховано {coverage.counted.toLocaleString('uk-UA')} відгуків із ліміту {limit}.
      </p>
    )
  }
  return (
    <p className="max-w-3xl text-sm text-muted-foreground">
      Підрахунок охоплює всі {coverage.counted.toLocaleString('uk-UA')} відгуки готелю, усі статуси публікації. Обмеження вибірки немає. Шкали не змішуються.
    </p>
  )
}

function Breakdowns({ analytics }: { analytics: ReviewAnalytics }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Статуси публікації">
          <ShareBars rows={countRows(analytics.publicationStatus, PUBLICATION_LABELS)} empty="Статусів немає." />
        </Panel>
        <Panel title="Походження відгуку">
          <ShareBars rows={countRows(analytics.origin, ORIGIN_LABELS)} empty="Походжень немає." />
        </Panel>
        <Panel title="Джерело операції">
          <ShareBars rows={countRows(analytics.transactionSource, TRANSACTION_SOURCE_LABELS)} empty="Джерел немає." />
        </Panel>
        <Panel title="Відповіді адміністратора">
          {analytics.replies && analytics.replies.denominator > 0 ? (
            <p className="text-sm">
              З відповіддю {analytics.replies.withReply} з {analytics.replies.denominator}. Без відповіді {analytics.replies.withoutReply}.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">Відповідей рахувати ні з чого.</p>
          )}
        </Panel>
      </div>
      {analytics.scales ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <ScalePanel title="Готель за місяцями" series={analytics.scales.hotel} />
          <ScalePanel title="Ресторан, внутрішні, за місяцями" series={analytics.scales.restaurantInternal} />
          <ScalePanel title="Ресторан, Choice, за місяцями" series={analytics.scales.restaurantChoice} />
        </div>
      ) : null}
    </div>
  )
}

function ScalePanel({ title, series }: { title: string; series: AnalyticsScaleSeries }) {
  const rows = Object.entries(series.distribution).map(([key, value]) => ({ key, label: key, value }))
  return (
    <Panel title={title}>
      <p className="text-sm text-muted-foreground">Шкала {series.scaleLabel}. Середні цього місяця не змішуються з іншими шкалами.</p>
      <ShareBars rows={rows} empty="Оцінок у розподілі немає." />
      <MonthTrend points={series.monthly} />
    </Panel>
  )
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-md border border-border bg-surface px-4 py-4">
      <h2 className="font-medium">{title}</h2>
      {children}
    </section>
  )
}

function countRows(counts: Record<string, number> | null | undefined, labels: Record<string, string>) {
  return Object.entries(counts ?? {}).map(([key, value]) => ({ key, label: labels[key] ?? key, value }))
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
