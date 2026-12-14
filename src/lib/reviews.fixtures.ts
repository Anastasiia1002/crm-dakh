import type {
  ChoiceRun,
  ChoiceStatus,
  HistoricalCommit,
  HistoricalPreview,
  InvitationItem,
  ReviewAnalytics,
  ReviewDetail,
  ReviewListItem,
  ReviewListPage,
} from '@/lib/reviews'

function bucket(
  scaleLabel: string,
  count = 0,
  publishedCount = 0,
  averageOverall: string | null = null,
  criteria: ReviewAnalytics['hotel']['criteria'] = {},
) {
  return { scaleLabel, count, publishedCount, averageOverall, criteria }
}

export const emptyReviewAnalytics: ReviewAnalytics = {
  hotel: bucket('1-10'),
  restaurantInternal: bucket('1-5'),
  restaurantChoice: bucket('0-5'),
}

export const sampleReviewAnalytics: ReviewAnalytics = {
  hotel: bucket('1-10', 2, 1, '8.5', {
    BOOKING_PROCESS: { count: 2, average: '8.0' },
    COMMUNICATION: { count: 2, average: '9.0' },
    LOCATION: { count: 2, average: '8.5' },
    COMFORT: { count: 2, average: '8.0' },
    VALUE_FOR_MONEY: { count: 2, average: '7.5' },
    CLEANLINESS: { count: 2, average: '9.0' },
  }),
  restaurantInternal: bucket('1-5', 1, 0, '4.0', {
    SERVICE: { count: 1, average: '5.0' },
    FOOD_QUALITY: { count: 1, average: '4.0' },
  }),
  restaurantChoice: bucket('0-5', 1, 1, '4.5'),
}

const hotelReview: ReviewListItem = {
  id: 'review-hotel-demo',
  reviewType: 'HOTEL',
  origin: 'DAKH_FORM',
  transactionSource: 'HOTEL_BOOKING',
  customerOrigin: 'DAKH',
  publicationStatus: 'PENDING',
  overallRating: '8.5',
  sourceOverallRating: null,
  scaleMin: 1,
  scaleMax: 10,
  guestId: 'guest-demo',
  bookingId: 'booking-demo',
  restaurantOrderId: null,
  sourceCreatedAt: '2026-12-01T10:00:00.000Z',
}

const restaurantReview: ReviewListItem = {
  id: 'review-restaurant-demo',
  reviewType: 'RESTAURANT',
  origin: 'HISTORICAL_IMPORT',
  transactionSource: 'RESTAURANT_ORDER',
  customerOrigin: 'CSV',
  publicationStatus: 'HIDDEN',
  overallRating: '4.0',
  sourceOverallRating: '4.0',
  scaleMin: 1,
  scaleMax: 5,
  guestId: null,
  bookingId: null,
  restaurantOrderId: 'order-demo',
  sourceCreatedAt: '2026-11-02T12:00:00.000Z',
}

const choiceReview: ReviewListItem = {
  id: 'review-choice-demo',
  reviewType: 'RESTAURANT',
  origin: 'CHOICE_API',
  transactionSource: 'NONE',
  customerOrigin: 'CHOICE',
  publicationStatus: 'PUBLISHED',
  overallRating: '4.5',
  sourceOverallRating: '4.5',
  scaleMin: 0,
  scaleMax: 5,
  guestId: 'guest-demo',
  bookingId: null,
  restaurantOrderId: null,
  sourceCreatedAt: '2026-10-03T15:00:00.000Z',
}

export const sampleReviewList: ReviewListPage = {
  items: [hotelReview, restaurantReview, choiceReview],
  pagination: { page: 1, pageSize: 20, total: 22, totalPages: 2 },
}

export const emptyReviewList: ReviewListPage = {
  items: [],
  pagination: { page: 1, pageSize: 20, total: 0, totalPages: 1 },
}

export const sampleReviewDetail: ReviewDetail = {
  ...hotelReview,
  body: 'Демонстраційний текст відгуку для локальної перевірки.',
  replyText: 'Демонстраційна відповідь адміністратора.',
  ratings: [
    { criterion: 'CLEANLINESS', value: 9, scaleMin: 1, scaleMax: 10 },
    { criterion: 'COMFORT', value: 8, scaleMin: 1, scaleMax: 10 },
  ],
}

export const sampleGuestReviews: ReviewListItem[] = [hotelReview, choiceReview]

export const sampleInvitations: InvitationItem[] = [
  {
    id: 'invite-automatic',
    reviewType: 'HOTEL',
    status: 'SCHEDULED',
    scheduledFor: '2026-12-02T09:00:00.000Z',
    scheduledForKyiv: '02.12.2026, 11:00',
    recipientPresent: true,
    skipReason: null,
    failureReason: null,
    attemptCount: 0,
    bookingId: 'booking-demo',
    restaurantOrderId: null,
    schedulingOrigin: 'AUTOMATIC',
  },
  {
    id: 'invite-manual',
    reviewType: 'RESTAURANT',
    status: 'SENT',
    scheduledFor: '2026-12-03T09:00:00.000Z',
    scheduledForKyiv: '03.12.2026, 11:00',
    recipientPresent: true,
    skipReason: null,
    failureReason: null,
    attemptCount: 1,
    bookingId: null,
    restaurantOrderId: 'order-demo',
    schedulingOrigin: 'MANUAL',
  },
  {
    id: 'invite-ambiguous',
    reviewType: 'HOTEL',
    status: 'AMBIGUOUS',
    scheduledFor: '2026-12-04T09:00:00.000Z',
    scheduledForKyiv: '04.12.2026, 11:00',
    recipientPresent: true,
    skipReason: null,
    failureReason: 'PROVIDER_TIMEOUT',
    attemptCount: 1,
    bookingId: 'booking-demo',
    restaurantOrderId: null,
    schedulingOrigin: null,
  },
  {
    id: 'invite-skipped',
    reviewType: 'HOTEL',
    status: 'SKIPPED',
    scheduledFor: '2026-12-05T09:00:00.000Z',
    scheduledForKyiv: '05.12.2026, 11:00',
    recipientPresent: false,
    skipReason: 'MISSING_EMAIL',
    failureReason: null,
    attemptCount: 0,
    bookingId: 'booking-demo',
    restaurantOrderId: null,
    schedulingOrigin: 'MANUAL',
  },
]

export const sampleHistoricalPreview: HistoricalPreview = {
  ready: [0, 2],
  issues: [
    { index: 1, code: 'DUPLICATE_EXTERNAL_ID' },
    { index: 3, code: 'INVALID_OVERALL' },
    { index: -1, code: 'ROW_LIMIT' },
  ],
}

export const sampleHistoricalCommit: HistoricalCommit = {
  created: 2,
  invitationsSent: 0,
  published: 0,
}

export const choiceNotConfigured: ChoiceStatus = {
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
}

export const sampleChoiceRuns: ChoiceRun[] = [
  {
    id: 'run-demo',
    resource: 'FEEDBACK',
    trigger: 'MANUAL',
    dryRun: true,
    startedAt: '2026-12-01T08:00:00.000Z',
    completedAt: '2026-12-01T08:01:00.000Z',
    status: 'FAILED',
    fetchedCount: 0,
    createdCount: 0,
    updatedCount: 0,
    skippedCount: 0,
    conflictCount: 0,
    failedCount: 1,
    errorSummary: 'З’єднання не налаштовано',
  },
]
