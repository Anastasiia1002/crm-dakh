import { Link, useSearchParams } from 'react-router-dom'
import { GuestReviewsSection } from '@/components/guests/GuestReviewsSection'
import {
  choiceNotConfigured,
  emptyReviewAnalytics,
  emptyReviewList,
  sampleChoiceRuns,
  sampleGuestHistory,
  sampleHistoricalCommit,
  sampleHistoricalPreview,
  sampleInvitationPagination,
  sampleInvitations,
  sampleReviewAnalytics,
  sampleReviewDetail,
  sampleReviewList,
} from '@/lib/reviews.fixtures'
import { ChoiceStatusPage } from '@/pages/reviews/ChoiceStatusPage'
import { ReviewDetailPage } from '@/pages/reviews/ReviewDetailPage'
import { ReviewImportPage } from '@/pages/reviews/ReviewImportPage'
import { ReviewInvitationsPage } from '@/pages/reviews/ReviewInvitationsPage'
import { ReviewsListPage } from '@/pages/reviews/ReviewsListPage'
import { ReviewsOverviewPage } from '@/pages/reviews/ReviewsOverviewPage'
import { cn } from '@/lib/utils'

const screens = [
  ['overview', 'Огляд'],
  ['empty', 'Порожньо'],
  ['list', 'Усі відгуки'],
  ['list-empty', 'Порожній список'],
  ['detail', 'Картка'],
  ['invitations', 'Історія розсилок'],
  ['invitations-empty', 'Порожня історія'],
  ['invitations-disabled', 'Автоматизацію вимкнено'],
  ['import', 'Імпорт'],
  ['import-confirm', 'Підтвердження'],
  ['guest', 'Гість'],
  ['choice', 'Choice'],
] as const

export function ReviewsModulePreview() {
  const [params] = useSearchParams()
  const screen = params.get('screen') ?? 'overview'

  return (
    <div className="min-h-screen bg-background px-4 py-6 sm:px-8">
      <nav aria-label="Демонстрація відгуків" className="mb-6 flex gap-1 overflow-x-auto border-b border-border">
        {screens.map(([id, label]) => (
          <Link
            key={id}
            to={`/preview/reviews?screen=${id}`}
            className={cn(
              'inline-flex min-h-11 shrink-0 items-center px-3 text-sm',
              screen === id ? 'border-b-2 border-primary font-semibold text-primary' : 'text-muted-foreground',
            )}
          >
            {label}
          </Link>
        ))}
      </nav>
      {screen === 'overview' ? <ReviewsOverviewPage analytics={sampleReviewAnalytics} total={3} /> : null}
      {screen === 'empty' ? <ReviewsOverviewPage analytics={emptyReviewAnalytics} total={0} /> : null}
      {screen === 'list' ? <ReviewsListPage page={sampleReviewList} /> : null}
      {screen === 'list-empty' ? <ReviewsListPage page={emptyReviewList} /> : null}
      {screen === 'detail' ? <ReviewDetailPage review={sampleReviewDetail} /> : null}
      {screen === 'invitations' ? <ReviewInvitationsPage items={sampleInvitations} pagination={sampleInvitationPagination} /> : null}
      {screen === 'invitations-empty' ? <ReviewInvitationsPage items={[]} pagination={{ page: 1, pageSize: 20, total: 0, totalPages: 0, truncated: false }} /> : null}
      {screen === 'invitations-disabled' ? (
        <ReviewInvitationsPage items={[]} pagination={{ page: 1, pageSize: 20, total: 0, totalPages: 0, truncated: false }} automationDisabled />
      ) : null}
      {screen === 'import' ? <ReviewImportPage preview={sampleHistoricalPreview} committed={sampleHistoricalCommit} /> : null}
      {screen === 'import-confirm' ? <ReviewImportPage preview={sampleHistoricalPreview} confirmOpen /> : null}
      {screen === 'guest' ? (
        <div className="max-w-3xl">
          <GuestReviewsSection guestId="guest-demo" history={{ ...sampleGuestHistory, invitations: sampleInvitations.slice(0, 2) }} />
        </div>
      ) : null}
      {screen === 'choice' ? <ChoiceStatusPage status={choiceNotConfigured} runs={sampleChoiceRuns} /> : null}
    </div>
  )
}
