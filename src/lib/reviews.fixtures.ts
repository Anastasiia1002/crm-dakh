import type {
  ChoiceRun,
  ChoiceStatus,
  GuestReviewHistory,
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
  population: 'ALL_PUBLICATION_STATUSES',
  coverage: { capped: false, limit: null, counted: 4, truncated: false },
  publicationStatus: { PENDING: 2, PUBLISHED: 1, HIDDEN: 1, REJECTED: 0 },
  origin: { DAKH_FORM: 2, CHOICE_API: 1, HISTORICAL_IMPORT: 1, MANUAL: 0 },
  transactionSource: { HOTEL_BOOKING: 2, RESTAURANT_ORDER: 1, RESTAURANT_RESERVATION: 0, NONE: 1 },
  replies: { withReply: 1, withoutReply: 3, denominator: 4 },
  scales: {
    hotel: { scaleMin: 1, scaleMax: 10, scaleLabel: '1-10', count: 2, distribution: { '8.0': 1, '9.0': 1 }, monthly: [{ month: '2026-12', count: 2, averageOverall: '8.5' }] },
    restaurantInternal: { scaleMin: 1, scaleMax: 5, scaleLabel: '1-5', count: 1, distribution: { '4.0': 1 }, monthly: [{ month: '2026-11', count: 1, averageOverall: '4.0' }] },
    restaurantChoice: { scaleMin: 0, scaleMax: 5, scaleLabel: '0-5', count: 1, distribution: { '4.5': 1 }, monthly: [] },
  },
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
  guestDisplayName: 'Анна Коваль',
  commentExcerpt: 'Тихий номер і спокійний сніданок.',
  bookingId: 'booking-demo',
  restaurantOrderId: null,
  restaurantReservationId: null,
  transaction: {
    kind: 'HOTEL_BOOKING',
    id: 'booking-demo',
    reference: null,
    status: 'CHECKED_OUT',
    startsAt: '2026-12-10T00:00:00.000Z',
    endsAt: '2026-12-12T00:00:00.000Z',
  },
  hasAdministratorReply: true,
  invitationChannel: 'EMAIL',
  sourceCreatedAt: '2026-12-01T10:00:00.000Z',
  createdAt: '2026-12-01T10:00:00.000Z',
  publishedAt: null,
  repliedAt: '2026-12-02T11:00:00.000Z',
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
  guestDisplayName: null,
  commentExcerpt: 'Смачна вечеря.',
  bookingId: null,
  restaurantOrderId: 'order-demo',
  restaurantReservationId: null,
  transaction: {
    kind: 'RESTAURANT_ORDER',
    id: 'order-demo',
    reference: 'ORD-77',
    status: 'COMPLETED',
    startsAt: null,
    endsAt: null,
  },
  hasAdministratorReply: false,
  invitationChannel: null,
  sourceCreatedAt: '2026-11-02T12:00:00.000Z',
  createdAt: '2026-11-02T12:00:00.000Z',
  publishedAt: null,
  repliedAt: null,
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
  guestDisplayName: 'Анна Коваль',
  commentExcerpt: null,
  bookingId: null,
  restaurantOrderId: null,
  restaurantReservationId: null,
  transaction: null,
  hasAdministratorReply: false,
  invitationChannel: null,
  sourceCreatedAt: '2026-10-03T15:00:00.000Z',
  createdAt: '2026-10-03T15:00:00.000Z',
  publishedAt: '2026-10-04T09:00:00.000Z',
  repliedAt: null,
}

export const sampleReviewList: ReviewListPage = {
  items: [hotelReview, restaurantReview, choiceReview],
  pagination: { page: 1, pageSize: 20, total: 22, totalPages: 2 },
  supportsSearch: true,
}

export const emptyReviewList: ReviewListPage = {
  items: [],
  pagination: { page: 1, pageSize: 20, total: 0, totalPages: 1 },
  supportsSearch: false,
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

const invitationExtras = {
  sentAt: null as string | null,
  expiresAt: '2026-12-16T09:00:00.000Z',
  completedAt: null as string | null,
  guestId: '11111111-1111-4111-8111-111111111111',
  guestDisplayName: 'Анна Коваль',
  channel: 'EMAIL' as string | null,
  reviewId: null as string | null,
  transaction: null as InvitationItem['transaction'],
  enriched: true,
}

export const sampleGuestHistory: GuestReviewHistory = {
  guestId: 'guest-demo',
  guestDisplayName: 'Анна Коваль',
  items: [
    {
      ...hotelReview,
      body: 'Тихий номер і спокійний сніданок.',
      bodyKnown: true,
      replyText: 'Дякуємо, що написали.',
      replyKnown: true,
      ratings: [{ criterion: 'CLEANLINESS', value: 9, scaleMin: 1, scaleMax: 10 }],
    },
    {
      ...choiceReview,
      body: null,
      bodyKnown: true,
      replyText: null,
      replyKnown: true,
      ratings: [],
    },
  ],
  bookings: [{ id: 'booking-demo', status: 'CHECKED_OUT', checkIn: '2026-12-10T00:00:00.000Z', checkOut: '2026-12-12T00:00:00.000Z' }],
  restaurantOrders: [{ id: 'order-demo', reference: 'ORD-77', status: 'COMPLETED', completedAt: '2026-11-02T12:00:00.000Z' }],
  restaurantReservations: [],
  invitationsVisible: true,
  invitations: [],
}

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
    bookingId: 'a1b2c3d4-e5f6-4789-8abc-111111111111',
    restaurantOrderId: null,
    schedulingOrigin: 'AUTOMATIC',
    ...invitationExtras,
    transaction: { kind: 'HOTEL_BOOKING', id: 'a1b2c3d4-e5f6-4789-8abc-111111111111', reference: null, status: 'CHECKED_OUT' },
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
    ...invitationExtras,
    sentAt: '2026-12-03T09:05:00.000Z',
    transaction: { kind: 'RESTAURANT_ORDER', id: 'order-demo', reference: 'ORD-77', status: 'COMPLETED' },
  },
  {
    id: 'invite-completed',
    reviewType: 'HOTEL',
    status: 'COMPLETED',
    scheduledFor: '2026-12-01T09:00:00.000Z',
    scheduledForKyiv: '01.12.2026, 11:00',
    recipientPresent: true,
    skipReason: null,
    failureReason: null,
    attemptCount: 1,
    bookingId: 'a1b2c3d4-e5f6-4789-8abc-111111111111',
    restaurantOrderId: null,
    schedulingOrigin: 'AUTOMATIC',
    ...invitationExtras,
    sentAt: '2026-12-01T09:04:00.000Z',
    completedAt: '2026-12-02T18:00:00.000Z',
    reviewId: 'review-hotel-demo',
    transaction: { kind: 'HOTEL_BOOKING', id: 'a1b2c3d4-e5f6-4789-8abc-111111111111', reference: null, status: 'CHECKED_OUT' },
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
    bookingId: 'a1b2c3d4-e5f6-4789-8abc-111111111111',
    restaurantOrderId: null,
    schedulingOrigin: null,
    ...invitationExtras,
    sentAt: '2026-12-04T09:05:00.000Z',
    transaction: { kind: 'HOTEL_BOOKING', id: 'a1b2c3d4-e5f6-4789-8abc-111111111111', reference: null, status: 'CHECKED_OUT' },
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
    bookingId: 'a1b2c3d4-e5f6-4789-8abc-111111111111',
    restaurantOrderId: null,
    schedulingOrigin: 'MANUAL',
    ...invitationExtras,
    guestDisplayName: null,
    channel: 'EMAIL',
    transaction: { kind: 'HOTEL_BOOKING', id: 'a1b2c3d4-e5f6-4789-8abc-111111111111', reference: null, status: 'CHECKED_OUT' },
  },
]

export const sampleInvitationPagination = {
  page: 1,
  pageSize: 100,
  total: 5,
  totalPages: 1,
  truncated: false,
}

export const sampleHistoricalPreview: HistoricalPreview = {
  ready: [0, 2],
  issues: [
    { index: 1, code: 'DUPLICATE_EXTERNAL_ID' },
    { index: 3, code: 'INVALID_OVERALL' },
    { index: -1, code: 'ROW_LIMIT' },
  ],
  relationships: [
    { index: 0, guest: 'NOT_ATTEMPTED', transaction: { state: 'NOT_FOUND', kind: 'HOTEL_BOOKING', id: 'booking-missing' }, existingReview: false },
    { index: 1, guest: 'NOT_ATTEMPTED', transaction: { state: 'NOT_CHECKED' }, existingReview: null },
    { index: 2, guest: 'NOT_ATTEMPTED', transaction: { state: 'UNLINKED' }, existingReview: false },
    { index: 3, guest: 'NOT_ATTEMPTED', transaction: { state: 'NOT_CHECKED' }, existingReview: null },
  ],
}

export const sampleHistoricalCommit: HistoricalCommit = {
  created: 2,
  invitationsSent: 0,
  published: 0,
  relationships: [
    { index: 0, guest: 'NOT_ATTEMPTED', transaction: { state: 'NOT_FOUND', kind: 'HOTEL_BOOKING', id: 'booking-missing' }, existingReview: false },
    { index: 2, guest: 'NOT_ATTEMPTED', transaction: { state: 'UNLINKED' }, existingReview: false },
  ],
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
