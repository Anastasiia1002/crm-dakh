/**
 * Pre-UAT hardening: privacy, permissions, retries, and preserved CRM contracts.
 * Run: npx --yes tsx src/lib/uat-hardening.verify.ts
 */
import { readFileSync } from 'node:fs'
import { errorMessage } from './errors.ts'
import { ApiError } from './api-error.ts'
import { shouldRetryQuery } from './query-retry.ts'

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message)
}

function source(path: string) {
  return readFileSync(new URL(path, import.meta.url), 'utf8')
}

const html = source('../../index.html')
const robots = source('../../public/robots.txt')
const vercel = source('../../vercel.json')
assert(html.includes('name="robots" content="noindex"'), 'CRM HTML stays non-indexable')
assert(html.includes('name="referrer" content="no-referrer"'), 'CRM does not leak referrers')
assert(robots.includes('Disallow: /'), 'robots.txt blocks the CRM')
assert(vercel.includes('X-Robots-Tag'), 'Vercel documents send a robots header')

const productionApis = [
  '../api/accommodations.ts',
  '../api/availability.ts',
  '../api/rates.ts',
  '../api/settings.ts',
  '../api/users.ts',
  '../hooks/useHotel.ts',
  '../hooks/useBookings.ts',
]
for (const path of productionApis) {
  const text = source(path)
  assert(!text.includes('mocks/db'), `${path} does not import the mock guest database`)
  assert(!text.includes("from '@/mocks/"), `${path} does not import mock modules`)
}

const main = source('../main.tsx')
assert(main.includes('if (import.meta.env.DEV)'), 'password-reset mock stays development-only')
assert(!main.includes('serviceWorker'), 'no service worker caches private CRM data')

const auth = source('../hooks/useAuth.tsx')
assert(auth.includes('queryClient.clear()'), 'logout clears private query data')
assert(auth.includes('useMemo<AuthContextValue>'), 'auth context is memoized')
assert(auth.includes('staleTime: 30_000'), 'session stays briefly fresh instead of refetching on every focus tick')

const login = source('../pages/auth/LoginPage.tsx')
const router = source('../router/index.tsx')
assert(router.includes('rememberReturnPath'), 'soft login redirects remember the deep link')
assert(login.includes('peekReturnPath'), 'login restores the remembered deep link')
assert(login.includes('htmlFor="login-email"'), 'login email field is labelled')

const chessboard = source('../components/calendar/Chessboard.tsx')
assert(chessboard.includes('--calendar-compact-controls-height'), 'compact chessboard dates stick below the filter bar')
assert(source('../pages/calendar/CalendarPage.tsx').includes('aria-pressed={kind === item.id}'), 'calendar kind filters expose pressed state')
assert(source('../pages/guests/GuestPage.tsx').includes("hasPermission(user, 'bookings.create')"), 'guest booking CTA follows create permission')
assert(source('../pages/guests/GuestsPage.tsx').includes('searchDraft'), 'guest search waits before writing the query string')

assert(!shouldRetryQuery(0, new ApiError('x', 429, 'RATE_LIMIT')), '429 is not retried')
assert(
  errorMessage(new ApiError('x', 429, 'RATE_LIMIT', undefined, 12)).includes('12'),
  '429 copy includes Retry-After seconds',
)

const inquiries = source('../pages/inquiries/InquiriesPage.tsx')
const inquiryDetail = source('../pages/inquiries/InquiryDetailPage.tsx')
assert(inquiries.includes('MobileList'), 'inquiries have mobile cards')
assert(inquiries.includes("hasPermission(user, 'bookings.read')"), 'inquiries require booking read')
assert(inquiryDetail.includes('disabled={!inquiry.unitId || reserve.isPending}'), 'Instagram reservation stays blocked without a room')

const settings = source('../pages/settings/SettingsPage.tsx')
assert(settings.includes('blocker.reset()'), 'settings unsaved dialog can stay on the page')
assert(!settings.includes('form.reset('), 'failed settings saves keep field errors')

const pricing = source('../pages/rates/PriceWorkspace.tsx')
const rates = source('../pages/rates/RatesPage.tsx')
assert(pricing.includes('emptyPriceWorkspaceForm'), 'pricing editor still resets from the empty helper')
assert(pricing.includes('resetForm()'), 'successful price save still clears the form')
assert(rates.includes('key={editorEpoch}'), 'reopening the pricing editor remounts a clean form')
assert(source('../components/dates/DateRangePicker.tsx').includes('export function DateRangePicker'), 'shared DateRangePicker stays in place')

const bookingForm = source('../pages/bookings/BookingFormPage.tsx')
assert(bookingForm.includes('useBlocker(submitting)'), 'booking unsaved guard stays submission-only')

const nav = source('../router/nav.ts')
assert(nav.includes("permission: 'dashboard.read'"), 'dashboard nav is permission-gated')
assert(nav.includes("permission: 'bookings.read'"), 'bookings nav is permission-gated')
assert(source('../components/layout/Header.tsx').includes("hasPermission(user, 'settings.read')"), 'settings menu follows permission')
assert(source('../layouts/AdminLayout.tsx').includes('href="#main-content"'), 'skip link is present')

const reviewsApi = source('../api/reviews.ts')
assert(reviewsApi.includes('signal?: AbortSignal'), 'review reads can abort on navigation')
assert(source('../hooks/useReviews.ts').includes('OPERATIONAL_STALE_TIME'), 'review lists keep a short operational cache')
assert(source('../hooks/useInquiries.ts').includes('placeholderData'), 'inquiry paging keeps the previous page visible')

console.log('PASS: UAT hardening contracts')
