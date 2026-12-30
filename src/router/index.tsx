import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { Navigate, createBrowserRouter, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { RouteErrorPage } from '@/components/RouteErrorPage'
import { AuthRestoreState, PageSkeleton } from '@/components/ui/page-status'
import { consumeReturnPath, rememberReturnPath, SLOW_AUTH_MS } from '@/lib/session-policy'

const LoginPage = lazy(async () => ({ default: (await import('@/pages/auth/LoginPage')).LoginPage }))
const InviteAcceptPage = lazy(async () => ({ default: (await import('@/pages/auth/InviteAcceptPage')).InviteAcceptPage }))
const ForgotPasswordPage = lazy(async () => ({ default: (await import('@/pages/auth/ForgotPasswordPage')).ForgotPasswordPage }))
const ResetPasswordPage = lazy(async () => ({ default: (await import('@/pages/auth/ResetPasswordPage')).ResetPasswordPage }))
const AdminLayout = lazy(async () => ({ default: (await import('@/layouts/AdminLayout')).AdminLayout }))
const DashboardPage = lazy(async () => ({ default: (await import('@/pages/dashboard/DashboardPage')).DashboardPage }))
const AnalyticsPage = lazy(async () => ({ default: (await import('@/pages/analytics/AnalyticsPage')).AnalyticsPage }))
const BookingsPage = lazy(async () => ({ default: (await import('@/pages/bookings/BookingsPage')).BookingsPage }))
const InquiriesPage = lazy(async () => ({ default: (await import('@/pages/inquiries/InquiriesPage')).InquiriesPage }))
const InquiryDetailPage = lazy(async () => ({ default: (await import('@/pages/inquiries/InquiryDetailPage')).InquiryDetailPage }))
const BookingFormPage = lazy(async () => ({ default: (await import('@/pages/bookings/BookingFormPage')).BookingFormPage }))
const BookingDetailPage = lazy(async () => ({ default: (await import('@/pages/bookings/BookingDetailPage')).BookingDetailPage }))
const CalendarPage = lazy(async () => ({ default: (await import('@/pages/calendar/CalendarPage')).CalendarPage }))
const GuestsPage = lazy(async () => ({ default: (await import('@/pages/guests/GuestsPage')).GuestsPage }))
const GuestPage = lazy(async () => ({ default: (await import('@/pages/guests/GuestPage')).GuestPage }))
const AccommodationsPage = lazy(async () => ({ default: (await import('@/pages/accommodations/AccommodationsPage')).AccommodationsPage }))
const AccommodationEditorPage = lazy(async () => ({ default: (await import('@/pages/accommodations/AccommodationEditorPage')).AccommodationEditorPage }))
const RatesPage = lazy(async () => ({ default: (await import('@/pages/rates/RatesPage')).RatesPage }))
const ServicesPage = lazy(async () => ({ default: (await import('@/pages/services/ServicesPage')).ServicesPage }))
const PromoCodesPage = lazy(async () => ({ default: (await import('@/pages/promo-codes/PromoCodesPage')).PromoCodesPage }))
const SettingsPage = lazy(async () => ({ default: (await import('@/pages/settings/SettingsPage')).SettingsPage }))
const EmailTemplatesPage = lazy(async () => ({ default: (await import('@/pages/settings/EmailTemplatesPage')).EmailTemplatesPage }))
const ReviewsLayout = lazy(async () => ({ default: (await import('@/pages/reviews/ReviewsLayout')).ReviewsLayout }))
const ReviewsOverviewPage = lazy(async () => ({ default: (await import('@/pages/reviews/ReviewsOverviewPage')).ReviewsOverviewPage }))
const ReviewsListPage = lazy(async () => ({ default: (await import('@/pages/reviews/ReviewsListPage')).ReviewsListPage }))
const ReviewDetailPage = lazy(async () => ({ default: (await import('@/pages/reviews/ReviewDetailPage')).ReviewDetailPage }))
const ReviewInvitationsPage = lazy(async () => ({ default: (await import('@/pages/reviews/ReviewInvitationsPage')).ReviewInvitationsPage }))
const ReviewImportPage = lazy(async () => ({ default: (await import('@/pages/reviews/ReviewImportPage')).ReviewImportPage }))
const ReviewSettingsPage = lazy(async () => ({ default: (await import('@/pages/reviews/ReviewSettingsPage')).ReviewSettingsPage }))
const ChoiceStatusPage = lazy(async () => ({ default: (await import('@/pages/reviews/ChoiceStatusPage')).ChoiceStatusPage }))
const UsersPage = lazy(async () => ({ default: (await import('@/pages/users/UsersPage')).UsersPage }))
const UserEditorPage = lazy(async () => ({ default: (await import('@/pages/users/UserEditorPage')).UserEditorPage }))
const AuditPage = lazy(async () => ({ default: (await import('@/pages/audit/AuditPage')).AuditPage }))
const ProfilePage = lazy(async () => ({ default: (await import('@/pages/users/ProfilePage')).ProfilePage }))
const NotFoundPage = lazy(async () => ({ default: (await import('@/pages/NotFoundPage')).NotFoundPage }))

function RequireAuth() {
  const { user, isLoading, canRetryRestore, restoreError, retryRestore } = useAuth()
  const location = useLocation()
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    if (!isLoading) {
      setSlow(false)
      return
    }
    const timer = window.setTimeout(() => setSlow(true), SLOW_AUTH_MS)
    return () => window.clearTimeout(timer)
  }, [isLoading])

  useEffect(() => {
    if (user) consumeReturnPath(window.sessionStorage)
  }, [user])

  if (canRetryRestore) {
    return <AuthRestoreState error={restoreError} onRetry={retryRestore} />
  }
  if (isLoading) {
    return <AuthRestoreState slow={slow} />
  }
  if (!user) {
    const from = `${location.pathname}${location.search}`
    rememberReturnPath(from, window.sessionStorage)
    return <Navigate to="/login" replace state={{ from }} />
  }
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminLayout />
    </Suspense>
  )
}

const basename = import.meta.env.BASE_URL.replace(/\/$/, '')

function PublicPage({ children }: { children: ReactNode }) {
  return <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
}

export const router = createBrowserRouter(
  [
    {
      errorElement: <RouteErrorPage />,
      children: [
    { path: '/login', element: <PublicPage><LoginPage /></PublicPage> },
    { path: '/invite', element: <PublicPage><InviteAcceptPage /></PublicPage> },
    { path: '/forgot-password', element: <PublicPage><ForgotPasswordPage /></PublicPage> },
    { path: '/reset-password', element: <PublicPage><ResetPasswordPage /></PublicPage> },
    {
      path: '/admin',
      element: <RequireAuth />,
      errorElement: <RouteErrorPage />,
      children: [
        { index: true, element: <DashboardPage /> },
        { path: 'analytics', element: <AnalyticsPage /> },
        { path: 'bookings', element: <BookingsPage /> },
        { path: 'bookings/new', element: <BookingFormPage /> },
        { path: 'bookings/:id', element: <BookingDetailPage /> },
        { path: 'bookings/:id/edit', element: <BookingFormPage /> },
        { path: 'inquiries', element: <InquiriesPage /> },
        { path: 'inquiries/:id', element: <InquiryDetailPage /> },
        { path: 'calendar', element: <CalendarPage /> },
        { path: 'guests', element: <GuestsPage /> },
        { path: 'guests/:id', element: <GuestPage /> },
        { path: 'accommodations', element: <AccommodationsPage /> },
        { path: 'accommodations/new', element: <AccommodationEditorPage /> },
        { path: 'accommodations/:id/edit', element: <AccommodationEditorPage /> },
        { path: 'rates', element: <RatesPage /> },
        { path: 'services', element: <ServicesPage /> },
        { path: 'promo-codes', element: <PromoCodesPage /> },
        { path: 'settings', element: <SettingsPage /> },
        { path: 'settings/email-templates', element: <EmailTemplatesPage /> },
        {
          path: 'reviews',
          element: <ReviewsLayout />,
          children: [
            { index: true, element: <ReviewsOverviewPage /> },
            { path: 'all', element: <ReviewsListPage /> },
            { path: 'all/:id', element: <ReviewDetailPage /> },
            { path: 'invitations', element: <ReviewInvitationsPage /> },
            { path: 'import', element: <ReviewImportPage /> },
            { path: 'settings', element: <ReviewSettingsPage /> },
            { path: 'choice', element: <ChoiceStatusPage /> },
          ],
        },
        { path: 'users', element: <UsersPage /> },
        { path: 'users/:userId/edit', element: <UserEditorPage /> },
        { path: 'audit', element: <AuditPage /> },
        { path: 'profile', element: <ProfilePage /> },
        { path: '*', element: <NotFoundPage /> },
      ],
    },
    ...(import.meta.env.DEV
      ? [
          {
            path: '/preview/review-settings',
            lazy: async () => {
              const module = await import('@/pages/reviews/ReviewSettingsPreview')
              return { Component: module.ReviewSettingsPreview }
            },
          },
          {
            path: '/preview/reviews',
            lazy: async () => {
              const module = await import('@/pages/reviews/ReviewsModulePreview')
              return { Component: module.ReviewsModulePreview }
            },
          },
        ]
      : []),
    { path: '/', element: <Navigate to="/admin" replace /> },
    { path: '*', element: <Navigate to="/admin" replace /> },
      ],
    },
  ],
  { basename: basename || undefined },
)
