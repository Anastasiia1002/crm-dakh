import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { GuestBookingHistory } from '@/components/guests/GuestBookingHistory'
import { GuestReviewsSection } from '@/components/guests/GuestReviewsSection'
import { GuestForm } from '@/components/guests/GuestForm'
import { GuestStats } from '@/components/guests/GuestStats'
import { AccessDenied } from '@/components/ui/access-denied'
import { Button } from '@/components/ui/button'
import { Pagination } from '@/components/ui/pagination'
import { LoadingState } from '@/components/ui/states'
import { useAuth } from '@/hooks/useAuth'
import { useGuestHistory, useGuestProfile, useSaveGuest } from '@/hooks/useGuestDirectory'
import { guestFailure, guestFailureMessage, guestPlaceLabel, guestSaveHint } from '@/lib/admin-guests'
import { guestSourceSummary } from '@/lib/choice-identities'
import { formatDateTime } from '@/lib/format'
import { hasPermission } from '@/lib/permissions'
import { canWriteGuests } from '@/lib/roles'

const HISTORY_PAGE_SIZE = 20

export function GuestPage() {
  const { user } = useAuth()
  const canRead = hasPermission(user, 'guests.read')
  const canWrite = canWriteGuests(user)
  const canCreateBooking = hasPermission(user, 'bookings.create')
  const { id = '' } = useParams()
  const [historyPage, setHistoryPage] = useState(1)
  const [historyGuestId, setHistoryGuestId] = useState(id)
  const [editing, setEditing] = useState(false)
  const [hint, setHint] = useState<string | null>(null)
  const save = useSaveGuest()
  if (id !== historyGuestId) {
    setHistoryGuestId(id)
    setHistoryPage(1)
    setEditing(false)
  }
  const activeHistoryPage = id === historyGuestId ? historyPage : 1
  const profile = useGuestProfile(id, { enabled: canRead })
  const history = useGuestHistory(id, { page: activeHistoryPage, limit: HISTORY_PAGE_SIZE }, canRead && profile.isSuccess)
  const profileFailure = profile.isError ? guestFailure(profile.error) : null
  const historyFailure = history.isError ? guestFailure(history.error) : null

  if (!canRead) {
    return <AccessDenied detail="Картка клієнта доступна співробітникам із правом перегляду гостей." />
  }

  if (profile.isLoading) return <LoadingState />
  if (profileFailure || !profile.data) {
    return (
      <div className="space-y-4">
        <Link to="/admin/guests" className="text-sm text-muted-foreground hover:text-foreground">
          ← Клієнти
        </Link>
        <p className="text-sm">{guestFailureMessage(profileFailure ?? 'unavailable')}</p>
        {profileFailure !== 'missing' ? (
          <Button size="sm" variant="outline" onClick={() => void profile.refetch()}>
            Спробувати ще раз
          </Button>
        ) : null}
      </div>
    )
  }

  const { guest, stats } = profile.data
  const notes = guest.notes?.trim()
  const fields = [
    { label: 'Імʼя та прізвище', value: [guest.firstName, guest.lastName].map((part) => part.trim()).filter(Boolean).join(' '), prominent: true },
    { label: 'Джерело', value: guestSourceSummary(profile.data.sources) },
    { label: 'Email', value: guest.email || '—' },
    { label: 'Телефон', value: guest.phone || '—' },
    { label: 'Країна і місто', value: guestPlaceLabel(guest.country, guest.city) },
    { label: 'Картку створено', value: formatDateTime(guest.createdAt) },
  ]

  return (
    <div className="max-w-5xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/admin/guests" className="text-sm text-muted-foreground hover:text-foreground">
          ← Клієнти
        </Link>
        <div className="flex flex-wrap gap-2">
          {canCreateBooking ? (
            <Button asChild variant="outline">
              <Link to={`/admin/bookings/new?guestId=${encodeURIComponent(guest.id)}`}>Створити бронювання</Link>
            </Button>
          ) : null}
          {canWrite ? (
            <Button onClick={() => setEditing((open) => !open)}>
              {editing ? 'Закрити редагування' : 'Редагувати'}
            </Button>
          ) : null}
        </div>
      </div>

      {editing && canWrite ? (
        <section className="rounded-md border border-border bg-surface p-5">
          <GuestForm
            guest={guest}
            contactLocked={guest.contactShared}
            submitLabel="Зберегти"
            pending={save.isPending}
            duplicateHint={hint}
            onCancel={() => setEditing(false)}
            onSubmit={(values) => {
              setHint(null)
              void save.mutateAsync({ ...values, id: guest.id }).then(
                () => setEditing(false),
                (error: unknown) => {
                  setHint(guestSaveHint(error))
                },
              )
            }}
          />
        </section>
      ) : (
        <section className="rounded-md border border-border bg-surface p-5">
          <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {fields.map((field) => (
              <div key={field.label} className={field.prominent ? 'sm:col-span-2' : undefined}>
                <dt className="text-[11px] tracking-[0.12em] text-muted uppercase">{field.label}</dt>
                <dd className={field.prominent ? 'mt-2 font-serif text-4xl leading-none font-medium' : 'mt-1 text-sm'}>
                  {field.value}
                </dd>
              </div>
            ))}
            {notes ? (
              <div className="sm:col-span-2">
                <dt className="text-[11px] tracking-[0.12em] text-muted uppercase">Внутрішній коментар</dt>
                <dd className="mt-1 max-w-2xl text-sm whitespace-pre-wrap">{notes}</dd>
              </div>
            ) : null}
          </dl>
        </section>
      )}

      <GuestStats stats={stats} importedStats={profile.data.importedStats} />
      {profile.data.externalProfiles.length > 0 ? (
        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-medium">Зовнішні профілі</h2>
          <ul className="space-y-2">
            {profile.data.externalProfiles.map((profileRow) => (
              <li key={profileRow.id} className="rounded-md border border-border bg-surface px-4 py-3 text-sm">
                <p className="font-medium">{profileRow.displayName?.trim() || 'Без імені'}</p>
                <p className="text-muted-foreground">{profileRow.provider === 'CHOICE' ? 'ChoiceQR' : profileRow.provider}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <GuestReviewsSection guestId={id} />

      {history.isLoading ? <LoadingState /> : null}
      {historyFailure ? (
        <div className="space-y-3">
          <p className="text-sm">{guestFailureMessage(historyFailure)}</p>
          <Button size="sm" variant="outline" onClick={() => void history.refetch()}>
            Спробувати ще раз
          </Button>
        </div>
      ) : null}
      {history.data ? (
        <>
          <GuestBookingHistory history={history.data.items} />
          <Pagination
            page={history.data.page}
            pageSize={history.data.limit}
            total={history.data.total}
            onPageChange={setHistoryPage}
          />
        </>
      ) : null}
    </div>
  )
}
