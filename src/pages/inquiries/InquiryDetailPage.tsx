import { Link, useParams } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { AccessDenied } from '@/components/ui/access-denied'
import { PageHeader } from '@/components/ui/page-header'
import { PageSkeleton, QueryErrorState } from '@/components/ui/page-status'
import { useAuth } from '@/hooks/useAuth'
import { useCreateInquiryReservation, useInquiry, useUpdateInquiryStatus } from '@/hooks/useInquiries'
import { errorMessage } from '@/lib/errors'
import { availabilityNote } from '@/lib/inquiries'
import { inquirySourceLabel, inquiryStatusLabel } from '@/lib/labels'
import { hasPermission } from '@/lib/permissions'

export function InquiryDetailPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const canRead = hasPermission(user, 'bookings.read')
  const query = useInquiry(id, canRead)
  const update = useUpdateInquiryStatus(id)
  const reserve = useCreateInquiryReservation(id)
  const canUpdate = hasPermission(user, 'bookings.update')
  const inquiry = query.data

  if (!canRead) {
    return <AccessDenied detail="Запити доступні співробітникам із правом переглядати бронювання." />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Запит"
        description="Це запит, не бронювання. Створення запиту не резервує номер."
        actions={
          <Link className="text-sm underline-offset-4 hover:underline" to="/admin/inquiries">
            До списку
          </Link>
        }
      />
      {query.isLoading ? <PageSkeleton label="Завантажуємо запит…" /> : null}
      {query.isError ? (
        <QueryErrorState error={query.error} title="Не вдалося завантажити запит." onRetry={() => void query.refetch()} />
      ) : null}
      {inquiry ? (
        <div className="space-y-4 rounded-md border border-border bg-surface p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">{inquirySourceLabel[inquiry.source]}</Badge>
            <Badge tone={inquiry.status === 'OPEN' ? 'pending' : 'neutral'}>{inquiryStatusLabel[inquiry.status]}</Badge>
            {inquiry.bookingId ? (
              <Link className="text-sm underline-offset-4 hover:underline" to={`/admin/bookings/${inquiry.bookingId}`}>
                Попереднє бронювання
              </Link>
            ) : (
              <span className="text-sm text-muted-foreground">Бронювання не створено</span>
            )}
          </div>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Field label="Гість" value={inquiry.guest.name} />
            <Field label="Телефон" value={inquiry.guest.phone ?? 'Не вказано'} />
            <Field label="Email" value={inquiry.guest.email ?? 'Не вказано'} />
            <Field label="Номер" value={inquiry.unitName ?? 'Не обрано'} />
            <Field label="Заїзд" value={inquiry.checkin} />
            <Field label="Виїзд" value={inquiry.checkout} />
            <Field label="Дорослі" value={String(inquiry.adults)} />
            <Field label="Діти" value={String(inquiry.children)} />
          </dl>
          <p className="text-sm">{availabilityNote(inquiry.requestedUnitAvailable)}. Перед підтвердженням дат перевірте шахматку.</p>
          {inquiry.comment ? <p className="text-sm text-muted-foreground">{inquiry.comment}</p> : null}
          {update.isError ? <p className="text-sm text-destructive">{errorMessage(update.error)}</p> : null}
          {canUpdate ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {inquiry.bookingId ? null : (
                <Button
                  type="button"
                  loading={reserve.isPending}
                  disabled={!inquiry.unitId || reserve.isPending}
                  onClick={() => reserve.mutate()}
                >
                  Створити попереднє бронювання
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                loading={update.isPending}
                onClick={() => update.mutate(inquiry.status === 'OPEN' ? 'CLOSED' : 'OPEN')}
              >
                {inquiry.status === 'OPEN' ? 'Закрити запит' : 'Відкрити знову'}
              </Button>
            </div>
          ) : null}
          {!inquiry.unitId && !inquiry.bookingId ? (
            <p className="text-xs text-muted-foreground">Щоб створити резерв, у запиті має бути конкретний номер.</p>
          ) : null}
          {reserve.isError ? <p className="text-sm text-destructive">{errorMessage(reserve.error)}</p> : null}
        </div>
      ) : null}
    </div>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="mt-1 text-sm">{value}</dd>
    </div>
  )
}
