import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ApiError } from './api-error.ts'
import { errorMessage } from './errors.ts'
import { hasPermission } from './permissions.ts'
import {
  REVIEW_ANALYTICS_CAP,
  analyticsIsEmpty,
  criterionLabel,
  groupHistoricalIssues,
  manualInvitationBody,
  parseChoiceRuns,
  parseChoiceStatus,
  parseGuestReviews,
  parseHistoricalCommit,
  parseHistoricalPreview,
  parseInvitation,
  parseInvitationCreate,
  parseInvitations,
  parseReviewAnalytics,
  parseReviewDetail,
  parseReviewList,
  invitationCanCancel,
  invitationCanResend,
  invitationListSearch,
  invitationMatchesHistorySearch,
  invitationStatusLabel,
  invitationStayReference,
  kyivDayStartInstant,
  kyivScheduledRange,
  reviewListSearch,
  reviewSearchParam,
} from './reviews.ts'

const hotel = {
  id: 'review-1',
  reviewType: 'HOTEL',
  origin: 'DAKH_FORM',
  transactionSource: 'HOTEL_BOOKING',
  customerOrigin: 'DAKH',
  publicationStatus: 'PENDING',
  overallRating: '8.5',
  sourceOverallRating: null,
  scaleMin: 1,
  scaleMax: 10,
  guestId: 'guest-1',
  bookingId: 'booking-1',
  restaurantOrderId: null,
  sourceCreatedAt: '2026-12-01T10:00:00.000Z',
}

const analytics = parseReviewAnalytics({
  hotel: { scaleLabel: '1-10', count: 1, publishedCount: 0, averageOverall: '8.5', criteria: { CLEANLINESS: { count: 1, average: '9.0' } } },
  restaurantInternal: { scaleLabel: '1-5', count: 1, publishedCount: 0, averageOverall: '4.0', criteria: { FOOD_QUALITY: { count: 1, average: '4.0' } } },
  restaurantChoice: { scaleLabel: '0-5', count: 1, publishedCount: 1, averageOverall: '4.5', criteria: {} },
})
assert.equal(analytics?.hotel.scaleLabel, '1-10')
assert.equal(analytics?.restaurantInternal.scaleLabel, '1-5')
assert.equal(analytics?.restaurantChoice.scaleLabel, '0-5')
assert.equal(criterionLabel('CLEANLINESS'), 'Чистота')
assert.equal(criterionLabel('FOOD_QUALITY'), 'Якість страв')
assert.equal(analyticsIsEmpty({
  hotel: { scaleLabel: '1-10', count: 0, publishedCount: 0, averageOverall: null, criteria: {} },
  restaurantInternal: { scaleLabel: '1-5', count: 0, publishedCount: 0, averageOverall: null, criteria: {} },
  restaurantChoice: { scaleLabel: '0-5', count: 0, publishedCount: 0, averageOverall: null, criteria: {} },
}), true)
assert.equal(parseReviewAnalytics({ hotel: { count: 1 } }), null)
assert.equal(REVIEW_ANALYTICS_CAP, 5000)

const list = parseReviewList({
  items: [hotel, { ...hotel, id: 'review-2', reviewType: 'RESTAURANT', origin: 'CHOICE_API', transactionSource: 'NONE', customerOrigin: 'CHOICE', scaleMin: 0, scaleMax: 5, bookingId: null }],
  pagination: { page: 2, pageSize: 20, total: 22, totalPages: 2 },
})
assert.equal(list?.items.length, 2)
assert.equal(list?.pagination.page, 2)
assert.equal(list?.supportsSearch, false)
assert.equal(list?.items[0]?.guestDisplayName, null)
assert.equal(list?.items[0]?.hasAdministratorReply, null)
assert.equal(parseReviewList({ items: [{ ...hotel, body: 'hidden from list contract' }], pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 } })?.items[0] && 'body' in (parseReviewList({ items: [hotel], pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 } })?.items[0] ?? {}), false)

const detail = parseReviewDetail({
  ...hotel,
  body: 'Текст',
  replyText: 'Відповідь',
  ratings: [{ criterion: 'CLEANLINESS', value: 9, scaleMin: 1, scaleMax: 10, sourceProvided: true }],
})
assert.equal(detail?.ratings[0]?.criterion, 'CLEANLINESS')
assert.equal(detail?.replyText, 'Відповідь')
assert.equal(parseReviewDetail({ ...hotel, body: 'Текст', replyText: null, ratings: [] })?.ratings.length, 0)
assert.equal(parseGuestReviews({ items: [hotel] })?.items[0]?.id, 'review-1')

const search = reviewListSearch({
  reviewType: 'HOTEL',
  origin: 'DAKH_FORM',
  transactionSource: 'HOTEL_BOOKING',
  publicationStatus: 'PENDING',
  minRating: 8,
  maxRating: 10,
  from: '2026-12-01',
  to: '2026-12-14',
  guestId: 'guest-1',
  page: 2,
  pageSize: 20,
})
for (const key of ['reviewType', 'origin', 'transactionSource', 'publicationStatus', 'minRating', 'maxRating', 'from', 'to', 'guestId', 'page', 'pageSize']) {
  assert.match(search, new RegExp(`${key}=`))
}
assert.doesNotMatch(search, /(?:^|&)(?:q|search|text)=/)
assert.match(reviewListSearch({ page: 1, pageSize: 20, search: 'Анна' }), /search=%D0%90%D0%BD%D0%BD%D0%B0/)
assert.equal(reviewSearchParam('   ') .search, undefined)
assert.equal(reviewSearchParam('a'.repeat(81))?.error?.includes('80'), true)
assert.equal(reviewSearchParam('  Анна   Коваль ').search, 'Анна Коваль')

const legacyInvite = parseInvitation({
  id: 'invite-1',
  reviewType: 'HOTEL',
  status: 'AMBIGUOUS',
  scheduledFor: '2026-12-02T09:00:00.000Z',
  scheduledForKyiv: '02.12.2026, 11:00',
  recipientPresent: true,
  skipReason: null,
  failureReason: null,
  attemptCount: 1,
  bookingId: 'booking-1',
  restaurantOrderId: null,
})
assert.equal(legacyInvite?.schedulingOrigin, null)
assert.equal(legacyInvite?.enriched, false)
assert.equal(legacyInvite?.channel, null)
assert.equal(legacyInvite && 'token' in legacyInvite, false)
assert.equal(legacyInvite && 'tokenHash' in legacyInvite, false)
assert.equal(parseInvitation({ ...legacyInvite, schedulingOrigin: 'MANUAL', id: 'invite-1' })?.schedulingOrigin, 'MANUAL')
assert.equal(parseInvitationCreate({ status: 'SKIPPED', reason: 'NO_GUEST' })?.reason, 'NO_GUEST')
assert.equal(parseInvitationCreate({ token: 'secret' }), null)

const bookingOnly = manualInvitationBody({ bookingId: ' booking-1 ', restaurantOrderId: '' })
const orderOnly = manualInvitationBody({ bookingId: '', restaurantOrderId: 'order-1' })
const both = manualInvitationBody({ bookingId: 'booking-1', restaurantOrderId: 'order-1' })
const neither = manualInvitationBody({ bookingId: ' ', restaurantOrderId: ' ' })
assert.deepEqual('body' in bookingOnly ? bookingOnly.body : null, { bookingId: 'booking-1' })
assert.deepEqual('body' in orderOnly ? orderOnly.body : null, { restaurantOrderId: 'order-1' })
assert.equal('error' in both, true)
assert.equal('error' in neither, true)

const preview = parseHistoricalPreview({
  ready: [0],
  issues: [{ index: 1, code: 'DUPLICATE_EXTERNAL_ID' }, { index: 2, code: 'INVALID_RATING' }],
  fingerprints: ['do-not-render'],
})
assert.deepEqual(preview?.ready, [0])
assert.equal(preview && 'fingerprints' in preview, false)
const grouped = preview ? groupHistoricalIssues(preview) : null
assert.equal(grouped?.accepted, 1)
assert.equal(grouped?.duplicate.length, 1)
assert.equal(grouped?.invalid.length, 1)
assert.deepEqual(parseHistoricalCommit({ created: 2, invitationsSent: 0, published: 0 }), {
  created: 2,
  invitationsSent: 0,
  published: 0,
  relationships: null,
})
assert.equal(preview?.relationships, null)
assert.equal(parseHistoricalCommit({ ready: [0], issues: [], created: 1 }), null)

const enrichedList = parseReviewList({
  items: [{
    ...hotel,
    guestDisplayName: 'Анна Коваль',
    commentExcerpt: 'Тихий номер.',
    hasAdministratorReply: true,
    invitationChannel: 'EMAIL',
    transaction: { kind: 'HOTEL_BOOKING', id: 'booking-1', reference: null, status: 'CHECKED_OUT', startsAt: null, endsAt: null },
    token: 'must-not-survive',
  }],
  pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
})
assert.equal(enrichedList?.supportsSearch, true)
assert.equal(enrichedList?.items[0]?.guestDisplayName, 'Анна Коваль')
assert.equal(enrichedList?.items[0]?.commentExcerpt, 'Тихий номер.')
assert.equal(enrichedList?.items[0]?.hasAdministratorReply, true)
assert.equal(enrichedList && 'token' in (enrichedList.items[0] ?? {}), false)

const invitations = parseInvitations({
  items: [{ ...legacyInvite, sentAt: null, guestDisplayName: 'Анна Коваль', channel: 'EMAIL', token: 'secret', tokenHash: 'hash' }],
  pagination: { page: 1, pageSize: 100, total: 1, totalPages: 1, truncated: false },
})
assert.equal(invitations?.pagination?.total, 1)
assert.equal(invitations?.items[0]?.guestDisplayName, 'Анна Коваль')
assert.equal(invitations?.items[0]?.channel, 'EMAIL')
assert.equal(invitations?.items[0] && 'token' in invitations.items[0], false)
assert.equal(invitations?.supportsSearch, false)
assert.equal(parseInvitations({ items: [legacyInvite] })?.pagination, null)
assert.equal(parseInvitations({ items: [legacyInvite], supportsSearch: true })?.supportsSearch, true)
assert.equal(invitationListSearch({ status: 'AMBIGUOUS' }, false), 'status=AMBIGUOUS')
assert.doesNotMatch(invitationListSearch({ search: 'Анна' }, false), /search=/)
assert.match(invitationListSearch({ search: 'Анна', page: 1, pageSize: 20 }, true), /search=/)
assert.match(invitationListSearch({ status: 'SENT', schedulingOrigin: 'UNKNOWN', page: 2, pageSize: 500 }, true), /schedulingOrigin=UNKNOWN/)
assert.match(invitationListSearch({ pageSize: 500 }, true), /pageSize=100/)
assert.doesNotMatch(invitationListSearch({ status: 'SENT', schedulingOrigin: 'UNKNOWN' }, false), /schedulingOrigin/)
assert.equal(invitationStatusLabel({ status: 'SENT', reviewId: null }), 'Прийнято до відправки')
assert.equal(invitationStatusLabel({ status: 'COMPLETED', reviewId: 'review-1' }), 'Відгук отримано')
assert.equal(invitationStatusLabel({ status: 'COMPLETED', reviewId: null }), 'Завершено')
assert.equal(invitationStayReference({ bookingId: 'abcdef12-3456-7890', restaurantOrderId: null, transaction: { kind: 'HOTEL_BOOKING', id: 'abcdef12-3456-7890', reference: null, status: 'CHECKED_OUT' } }), 'abcdef12')
assert.equal(invitationStayReference({ bookingId: null, restaurantOrderId: 'order-1', transaction: { kind: 'RESTAURANT_ORDER', id: 'order-1', reference: 'ORD-77', status: 'COMPLETED' } }), 'ORD-77')
assert.equal(invitationCanResend({ status: 'SENT', reviewId: null }), true)
assert.equal(invitationCanResend({ status: 'FAILED', reviewId: null }), true)
assert.equal(invitationCanResend({ status: 'FAILED', reviewId: null, failureReason: 'ACCEPTED_OR_UNKNOWN' }), false)
assert.equal(invitationCanResend({ status: 'EXPIRED', reviewId: null }), true)
assert.equal(invitationCanResend({ status: 'SCHEDULED', reviewId: null }), false)
assert.equal(invitationCanResend({ status: 'CANCELLED', reviewId: null }), false)
assert.equal(invitationCanResend({ status: 'REVOKED', reviewId: null }), false)
assert.equal(invitationCanResend({ status: 'SKIPPED', reviewId: null, skipReason: 'MISSING_EMAIL', recipientPresent: false }), false)
assert.equal(invitationCanResend({ status: 'SKIPPED', reviewId: null, skipReason: 'NOT_ELIGIBLE', recipientPresent: true }), true)
assert.equal(invitationCanResend({ status: 'SKIPPED', reviewId: null, skipReason: 'COOLDOWN', recipientPresent: true }), false)
assert.equal(invitationCanResend({ status: 'SENT', reviewId: 'review-1' }), false)
assert.equal(invitationCanResend({ status: 'AMBIGUOUS', reviewId: null }), false)
assert.equal(invitationCanResend({ status: 'COMPLETED', reviewId: 'review-1' }), false)
assert.equal(invitationCanResend({ status: 'SENDING', reviewId: null }), false)
assert.equal(invitationCanCancel({ status: 'SCHEDULED', reviewId: null }), true)
assert.equal(invitationCanCancel({ status: 'COMPLETED', reviewId: 'review-1' }), false)
assert.equal(invitationCanCancel({ status: 'SENDING', reviewId: null }), false)
assert.equal(invitationMatchesHistorySearch({ guestDisplayName: 'Анна Коваль', bookingId: 'a1b2c3d4-e5f6-4789-8abc-111111111111', restaurantOrderId: null, transaction: { kind: 'HOTEL_BOOKING', id: 'a1b2c3d4-e5f6-4789-8abc-111111111111', reference: null, status: 'CHECKED_OUT' } }, 'Коваль'), true)
assert.equal(invitationMatchesHistorySearch({ guestDisplayName: 'Анна Коваль', bookingId: 'a1b2c3d4-e5f6-4789-8abc-111111111111', restaurantOrderId: null, transaction: { kind: 'HOTEL_BOOKING', id: 'a1b2c3d4-e5f6-4789-8abc-111111111111', reference: null, status: 'CHECKED_OUT' } }, 'a1b2c3d4'), true)
assert.equal(invitationMatchesHistorySearch({ guestDisplayName: 'Олег Шевченко', bookingId: null, restaurantOrderId: 'order-1', transaction: { kind: 'RESTAURANT_ORDER', id: 'order-1', reference: 'ORD-77', status: 'COMPLETED' } }, 'ORD-77'), true)
assert.equal(kyivDayStartInstant('2026-12-02'), '2026-12-01T22:00:00.000Z')
assert.equal(kyivDayStartInstant('2026-07-02'), '2026-07-01T21:00:00.000Z')
assert.deepEqual(kyivScheduledRange('2026-12-02', '2026-12-02'), {
  scheduledFrom: '2026-12-01T22:00:00.000Z',
  scheduledTo: '2026-12-02T22:00:00.000Z',
})

const guest = parseGuestReviews({
  guestId: 'guest-1',
  guestDisplayName: 'Анна Коваль',
  items: [{ ...hotel, body: 'Текст', replyText: 'Дякуємо', ratings: [{ criterion: 'CLEANLINESS', value: 9, scaleMin: 1, scaleMax: 10 }] }],
  bookings: [{ id: 'booking-1', status: 'CHECKED_OUT', checkIn: null, checkOut: null }],
  restaurantOrders: [],
  restaurantReservations: [],
  invitationsVisible: false,
  invitations: null,
})
assert.equal(guest?.items[0]?.replyText, 'Дякуємо')
assert.equal(guest?.invitationsVisible, false)
assert.equal(guest?.invitations, null)
assert.equal(guest?.bookings?.[0]?.status, 'CHECKED_OUT')
assert.equal(parseGuestReviews({ items: [hotel] })?.invitationsVisible, null)
assert.equal(parseGuestReviews({ items: [hotel] })?.items[0]?.replyKnown, false)

const richAnalytics = parseReviewAnalytics({
  hotel: { scaleLabel: '1-10', count: 1, publishedCount: 1, averageOverall: '8.0', criteria: {} },
  restaurantInternal: { scaleLabel: '1-5', count: 0, publishedCount: 0, averageOverall: null, criteria: {} },
  restaurantChoice: { scaleLabel: '0-5', count: 1, publishedCount: 0, averageOverall: '5.0', criteria: {} },
  population: 'ALL_PUBLICATION_STATUSES',
  coverage: { capped: false, limit: null, counted: 2, truncated: false },
  publicationStatus: { PENDING: 1, PUBLISHED: 1, HIDDEN: 0, REJECTED: 0 },
  origin: { DAKH_FORM: 1, CHOICE_API: 1, HISTORICAL_IMPORT: 0, MANUAL: 0 },
  transactionSource: { HOTEL_BOOKING: 1, RESTAURANT_ORDER: 0, RESTAURANT_RESERVATION: 0, NONE: 1 },
  replies: { withReply: 1, withoutReply: 1, denominator: 2 },
  scales: {
    hotel: { scaleMin: 1, scaleMax: 10, scaleLabel: '1-10', count: 1, distribution: { '8.0': 1 }, monthly: [{ month: '2027-01', count: 1, averageOverall: '8.0' }] },
    restaurantInternal: { scaleMin: 1, scaleMax: 5, scaleLabel: '1-5', count: 0, distribution: {}, monthly: [] },
    restaurantChoice: { scaleMin: 0, scaleMax: 5, scaleLabel: '0-5', count: 1, distribution: { '5.0': 1 }, monthly: [] },
  },
})
assert.equal(richAnalytics?.coverage?.capped, false)
assert.equal(richAnalytics?.coverage?.counted, 2)
assert.equal(richAnalytics?.replies?.denominator, 2)
assert.equal(richAnalytics?.scales?.hotel.monthly[0]?.month, '2027-01')
assert.equal(richAnalytics?.scales?.restaurantChoice.scaleMax, 5)
assert.equal(richAnalytics?.publicationStatus?.PUBLISHED, 1)
assert.equal(analytics?.coverage, null)

const linked = parseHistoricalPreview({
  ready: [0],
  issues: [],
  relationships: [{ index: 0, guest: 'NOT_ATTEMPTED', transaction: { state: 'NOT_FOUND', kind: 'HOTEL_BOOKING', id: 'booking-1' }, existingReview: false }],
})
assert.equal(linked?.relationships?.[0]?.guest, 'NOT_ATTEMPTED')
assert.equal(linked?.relationships?.[0]?.transaction.state, 'NOT_FOUND')
assert.equal(parseHistoricalPreview({ ready: [0], issues: [], relationships: [{ index: 0, guest: 'MERGED', transaction: { state: 'UNLINKED' }, existingReview: false }] }), null)

const choice = parseChoiceStatus({
  provider: 'CHOICE',
  status: 'NOT_CONFIGURED',
  enabled: false,
  syncEnabled: false,
  deliveryEnabled: false,
  restaurantInvitesEnabled: false,
  establishmentId: null,
  domain: null,
  credentialSource: 'none',
  lastErrorCode: null,
  lastSyncAt: null,
  webhookIngestion: 'not_implemented',
  accessToken: 'must-not-survive',
})
assert.equal(choice?.status, 'NOT_CONFIGURED')
assert.equal(choice && 'accessToken' in choice, false)
assert.equal(parseChoiceRuns({
  items: [{
    id: 'run-1',
    resource: 'ORDERS',
    trigger: 'MANUAL',
    dryRun: false,
    startedAt: '2026-12-01T08:00:00.000Z',
    completedAt: null,
    status: 'RUNNING',
    fetchedCount: 0,
    createdCount: 0,
    updatedCount: 0,
    skippedCount: 0,
    conflictCount: 0,
    failedCount: 0,
    errorSummary: null,
    checkpointJson: { cursor: 'secret' },
  }],
})?.items[0]?.resource, 'ORDERS')
assert.equal(parseChoiceStatus({ provider: 'OTHER', status: 'NOT_CONFIGURED' }), null)

assert.equal(hasPermission('receptionist', 'reviews.read'), true)
assert.equal(hasPermission('receptionist', 'reviews.moderate'), false)
assert.equal(hasPermission('receptionist', 'reviews.invitations.read'), true)
assert.equal(hasPermission('receptionist', 'reviews.invitations.manage'), false)
assert.equal(hasPermission('manager', 'reviews.moderate'), true)
assert.equal(hasPermission('manager', 'reviews.invitations.manage'), true)
assert.equal(hasPermission('manager', 'settings.update'), false)
assert.equal(hasPermission('manager', 'integrations.read'), false)
assert.equal(hasPermission('admin', 'integrations.read'), true)
assert.equal(hasPermission('admin', 'integrations.sync'), false)
assert.equal(hasPermission('admin', 'settings.update'), true)
assert.equal(hasPermission('owner', 'integrations.sync'), true)
assert.equal(hasPermission({ role: 'owner', permissions: ['reviews.read'] }, 'reviews.moderate'), false)
assert.equal(hasPermission({ role: 'receptionist', permissions: ['reviews.moderate'] }, 'reviews.moderate'), true)
assert.equal(errorMessage(new ApiError('Недостатньо прав', 403, 'FORBIDDEN')), 'Недостатньо прав')
assert.equal(errorMessage(new ApiError('Сесія недійсна', 401, 'INVALID_SESSION')), 'Сесія недійсна. Увійдіть знову.')

function source(path: string) {
  return readFileSync(new URL(path, import.meta.url), 'utf8')
}

const api = source('../api/reviews.ts')
const pages = [
  '../pages/reviews/ReviewsOverviewPage.tsx',
  '../pages/reviews/ReviewsListPage.tsx',
  '../pages/reviews/ReviewDetailPage.tsx',
  '../pages/reviews/ReviewInvitationsPage.tsx',
  '../pages/reviews/ReviewImportPage.tsx',
  '../pages/reviews/ChoiceStatusPage.tsx',
  '../pages/reviews/ReviewsLayout.tsx',
  '../pages/reviews/ReviewSettingsPage.tsx',
].map(source).join('\n')

assert.match(api, /\/api\/admin\/reviews\/analytics/)
assert.match(api, /\/api\/admin\/reviews\?/)
assert.match(api, /\/moderation/)
assert.match(api, /\/reply/)
assert.match(api, /\/api\/admin\/review-invitations/)
assert.match(api, /\/api\/admin\/reviews\/historical\/file/)
assert.match(api, /\/api\/admin\/reviews\/historical\/preview/)
assert.match(api, /\/api\/admin\/reviews\/historical\/commit/)
assert.match(api, /\/api\/admin\/integrations\/choice\/status/)
assert.match(api, /\/api\/admin\/integrations\/choice\/runs/)
assert.doesNotMatch(api, /\/deliver/)
assert.match(api, /REVIEW_TYPE_REJECTED/)
assert.doesNotMatch(api, /reviewType:/)
assert.match(pages, /5 000|REVIEW_ANALYTICS_CAP/)
assert.match(pages, /Спільне середнє не рахується/)
assert.match(pages, /Токени запрошень не шукає/)
assert.match(pages, /Цей список не містить полів для пошуку на сервері/)
assert.match(pages, /Опублікувати/)
assert.match(pages, /Приховати/)
assert.match(pages, /Відхилити/)
assert.match(pages, /Автоматично це запрошення не повторюється/)
assert.match(pages, /відкликати не можна/)
assert.match(source('../pages/reviews/ReviewsLayout.tsx'), /Історія розсилок/)
assert.doesNotMatch(source('../pages/reviews/ReviewsLayout.tsx'), /Запрошення/)
assert.match(source('../pages/reviews/ReviewInvitationsPage.tsx'), /Історія розсилок поки порожня/)
assert.match(source('../pages/reviews/ReviewInvitationsPage.tsx'), /Автоматичні запити відгуків зараз вимкнено/)
assert.match(source('../pages/reviews/ReviewInvitationsPage.tsx'), /Прийнято до відправки|invitationStatusLabel/)
assert.doesNotMatch(source('../pages/reviews/ReviewInvitationsPage.tsx'), /Нове запрошення|Ідентифікатор гостя|Походження планування|\(UTC\)|Токен, адреса гостя|Сервер відповів|manualInvitationBody|invite-booking|invite-order/)
assert.doesNotMatch(source('../pages/reviews/ReviewInvitationsPage.tsx'), /createReviewInvitation|useCreateInvitation|getInvitationTemplate/)
assert.match(source('../pages/reviews/ReviewInvitationsPage.tsx'), /Europe\/Kyiv|formatDateTimeKyiv|kyivScheduledRange/)
assert.match(source('../pages/reviews/ReviewInvitationsPage.tsx'), /Пошук/)
assert.match(source('../pages/reviews/ReviewInvitationsPage.tsx'), /supportsSearch/)
assert.match(source('../pages/reviews/ReviewInvitationsPage.tsx'), /invitationCanResend/)
assert.match(source('../api/reviews.ts'), /resend[\s\S]*confirm: true/)
assert.match(source('../pages/reviews/ReviewInvitationsPage.tsx'), /invitationCanCancel/)
assert.doesNotMatch(source('../pages/reviews/ReviewInvitationsPage.tsx'), /guest@|token|\/review\//)
assert.doesNotMatch(pages, /dangerouslySetInnerHTML/)
assert.doesNotMatch(source('../pages/reviews/ChoiceStatusPage.tsx'), /\/connect|beginChoice|integrations\.sync/)
assert.match(source('../pages/reviews/ReviewImportPage.tsx'), /не об’єднує гостей/)
assert.match(source('../pages/reviews/ReviewImportPage.tsx'), /не надсилає листів/)
assert.match(source('../router/index.tsx'), /path: 'all\/:id'/)
assert.match(source('../router/index.tsx'), /path: 'invitations'/)
assert.match(source('../router/index.tsx'), /path: 'import'/)
assert.match(source('../router/index.tsx'), /path: 'choice'/)
assert.doesNotMatch(source('../router/index.tsx'), /reviews\/settings" replace/)
assert.match(source('../router/nav.ts'), /to: '\/admin\/reviews', label: 'Відгуки'/)
assert.match(source('../pages/guests/GuestPage.tsx'), /GuestReviewsSection/)
assert.doesNotMatch(source('../pages/reviews/ReviewsOverviewPage.tsx'), /reviews\.fixtures/)
assert.doesNotMatch(source('../pages/reviews/ReviewsListPage.tsx'), /reviews\.fixtures/)
assert.match(source('../pages/reviews/ReviewSettingsPage.tsx'), /Доступний канал: email/)
assert.doesNotMatch(source('../pages/reviews/ReviewSettingsPage.tsx'), /Viber|планувальник|системним перемикачем/)
assert.doesNotMatch(source('../pages/reviews/ReviewSettingsPage.tsx'), /Працює/)

console.log('reviews module verified')
