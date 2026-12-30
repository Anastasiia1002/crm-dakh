import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { listAllRoomTypes } from '@/api/accommodations'
import { AdminServicePicker } from '@/components/bookings/AdminServicePicker'
import { DateRangePicker } from '@/components/dates/DateRangePicker'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { AccessDenied } from '@/components/ui/access-denied'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { PageSkeleton, QueryErrorState } from '@/components/ui/page-status'
import { Textarea } from '@/components/ui/textarea'
import { useAdminServices } from '@/hooks/useAdminServices'
import { useAuth } from '@/hooks/useAuth'
import {
  useConvertInquiry,
  useCreateInquiryReservation,
  useInquiry,
  useInquiryAvailability,
  useInquiryQuote,
  useReplaceInquiryServices,
  useSaveInquiryWorkspace,
  useUpdateInquiryStatus,
} from '@/hooks/useInquiries'
import type { AdminServiceSelection } from '@/lib/admin-services'
import { SERVICE_CHARGE_BASIS_LABEL } from '@/lib/admin-services'
import { errorMessage } from '@/lib/errors'
import { formatDate, formatDateTimeKyiv, formatMoneyAmount } from '@/lib/format'
import {
  assignedUnitId,
  assignedUnitName,
  availabilityNote,
  stayNights,
  type Inquiry,
  type InquiryServiceLine,
} from '@/lib/inquiries'
import { inquiryProcessingLabel, inquiryReadinessLabel, inquirySourceLabel } from '@/lib/labels'
import { hasPermission } from '@/lib/permissions'
import { CATALOG_STALE_TIME } from '@/lib/queryClient'

type Draft = {
  guestName: string
  guestPhone: string
  guestEmail: string
  checkin: string
  checkout: string
  adults: string
  children: string
  childAges: string
  staffNotes: string
  mealPreferences: string
  specialRequests: string
  estimatedArrivalTime: string
  quotedPromoCode: string
  selectedRoomId: string
}

export function InquiryDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const canRead = hasPermission(user, 'bookings.read')
  const canUpdate = hasPermission(user, 'bookings.update')
  const canCreate = hasPermission(user, 'bookings.create')
  const query = useInquiry(id, canRead)
  const inquiry = query.data
  const availability = useInquiryAvailability(id, canRead && Boolean(inquiry) && !inquiry?.bookingId)
  const quote = useInquiryQuote(id, canRead && Boolean(assignedUnitId(inquiry ?? emptyInquiry())))
  const servicesCatalog = useAdminServices({ enabled: canRead })
  const roomTypes = useQuery({
    queryKey: ['admin-room-types-all', { active: undefined }],
    queryFn: ({ signal }) => listAllRoomTypes({}, signal),
    enabled: canRead,
    staleTime: CATALOG_STALE_TIME,
  })
  const categoryNameById = useMemo(() => {
    const names = new Map<string, string>()
    for (const type of roomTypes.data ?? []) names.set(type.id, type.name)
    return names
  }, [roomTypes.data])
  const save = useSaveInquiryWorkspace(id)
  const replaceServices = useReplaceInquiryServices(id)
  const update = useUpdateInquiryStatus(id)
  const reserve = useCreateInquiryReservation(id)
  const convert = useConvertInquiry(id)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [categoryFilter, setCategoryFilter] = useState('')
  const [acceptPriceChange, setAcceptPriceChange] = useState(false)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    if (!inquiry) return
    setDraft(draftFrom(inquiry))
    setDirty(false)
    setAcceptPriceChange(false)
  }, [inquiry])

  useEffect(() => {
    const onLeave = (event: BeforeUnloadEvent) => {
      if (!dirty) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [dirty])

  const selectedServices = useMemo<AdminServiceSelection[]>(
    () =>
      (inquiry?.services ?? [])
        .filter((line) => line.status === 'MATCHED' && line.serviceId)
        .map((line) => ({ serviceId: line.serviceId!, quantity: line.quantity })),
    [inquiry],
  )

  if (!canRead) {
    return <AccessDenied detail="Запити доступні співробітникам із правом переглядати бронювання." />
  }

  const locked = Boolean(inquiry?.bookingId) || inquiry?.status === 'CLOSED'
  const unitId = inquiry ? assignedUnitId(inquiry) : null

  async function persist() {
    if (!inquiry || !draft) return
    await save.mutateAsync({
      guestName: draft.guestName,
      guestPhone: draft.guestPhone || null,
      guestEmail: draft.guestEmail || null,
      checkin: draft.checkin,
      checkout: draft.checkout,
      adults: Number(draft.adults),
      children: Number(draft.children),
      childAges: parseAges(draft.childAges, Number(draft.children)),
      staffNotes: draft.staffNotes || null,
      mealPreferences: draft.mealPreferences || null,
      specialRequests: draft.specialRequests || null,
      estimatedArrivalTime: draft.estimatedArrivalTime || null,
      quotedPromoCode: draft.quotedPromoCode || null,
      selectedRoomId: draft.selectedRoomId || null,
      expectedUpdatedAt: inquiry.updatedAt,
    })
    setDirty(false)
  }

  async function persistServices(next: InquiryServiceLine[]) {
    await replaceServices.mutateAsync(
      next.map((line) => ({
        serviceId: line.serviceId,
        requestedName: line.requestedName,
        quantity: line.quantity,
        requestedDate: line.requestedDate,
        requestedTime: line.requestedTime,
        includedInRate: line.includedInRate,
        guestComment: line.guestComment,
        status: line.status,
        exclusionReason: line.exclusionReason,
      })),
    )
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
      {inquiry && draft ? (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="space-y-4">
            <section className="space-y-3 rounded-md border border-border bg-surface p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="neutral">{inquirySourceLabel[inquiry.source]}</Badge>
                <Badge tone={inquiry.processing === 'REQUIRES_REVIEW' ? 'warning' : 'pending'}>
                  {inquiryProcessingLabel[inquiry.processing]}
                </Badge>
                <Badge tone="neutral">{inquiryReadinessLabel[inquiry.guestReadiness ?? 'UNKNOWN']}</Badge>
                {inquiry.bookingId ? (
                  <Link className="text-sm underline-offset-4 hover:underline" to={`/admin/bookings/${inquiry.bookingId}`}>
                    Відкрити бронювання
                  </Link>
                ) : (
                  <span className="text-sm text-muted-foreground">Бронювання не створено</span>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                Створено {formatDateTimeKyiv(inquiry.createdAt)} · Оновлено {formatDateTimeKyiv(inquiry.updatedAt)}
              </p>
              {inquiry.requiresReview ? (
                <p className="text-sm text-destructive">Гість змінив дані. Перевірте конфлікти зі збереженими правками персоналу.</p>
              ) : null}
            </section>

            <section className="space-y-3 rounded-md border border-border bg-surface p-4">
              <h2 className="text-base font-medium">Гість</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Імʼя" value={draft.guestName} disabled={!canUpdate || locked} onChange={(value) => edit(setDraft, setDirty, 'guestName', value)} />
                <Field label="Телефон" value={draft.guestPhone} disabled={!canUpdate || locked} onChange={(value) => edit(setDraft, setDirty, 'guestPhone', value)} />
                <Field label="Email" value={draft.guestEmail} disabled={!canUpdate || locked} onChange={(value) => edit(setDraft, setDirty, 'guestEmail', value)} />
              </div>
            </section>

            <section className="space-y-3 rounded-md border border-border bg-surface p-4">
              <h2 className="text-base font-medium">Проживання</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-sm sm:col-span-2">
                  <span className="text-muted-foreground">Дати проживання</span>
                  <DateRangePicker
                    start={draft.checkin}
                    end={draft.checkout}
                    allowPast
                    disabled={!canUpdate || locked}
                    placeholder="Оберіть дати"
                    onChange={({ start, end }) => {
                      setDraft({ ...draft, checkin: start, checkout: end || draft.checkout })
                      setDirty(true)
                    }}
                  />
                </label>
                <Field label="Дорослі" type="number" value={draft.adults} disabled={!canUpdate || locked} onChange={(value) => edit(setDraft, setDirty, 'adults', value)} />
                <Field label="Діти" type="number" value={draft.children} disabled={!canUpdate || locked} onChange={(value) => edit(setDraft, setDirty, 'children', value)} />
                <Field
                  label="Вік дітей"
                  value={draft.childAges}
                  disabled={!canUpdate || locked}
                  onChange={(value) => edit(setDraft, setDirty, 'childAges', value)}
                />
                <Field
                  label="Орієнтовний час заїзду"
                  type="time"
                  value={draft.estimatedArrivalTime}
                  disabled={!canUpdate || locked}
                  onChange={(value) => edit(setDraft, setDirty, 'estimatedArrivalTime', value)}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                {stayNights(draft.checkin, draft.checkout)} ночей. Діти не займають дорослу місткість номера.
              </p>
            </section>

            <section className="space-y-3 rounded-md border border-border bg-surface p-4">
              <h2 className="text-base font-medium">Розміщення</h2>
              <p className="text-sm">
                Запит гостя: {inquiry.requestedCategoryName ?? inquiry.categoryName ?? 'категорію не вказано'}
                {inquiry.requestedAccommodationName ? ` · ${inquiry.requestedAccommodationName}` : ''}
              </p>
              <p className="text-sm text-muted-foreground">
                {inquiry.unitId
                  ? `Гість указав конкретний номер: ${inquiry.unitName ?? 'обраний номер'}.`
                  : 'Гість обрав категорію або побажання. Конкретний номер ще не призначено.'}
              </p>
              <p className="text-sm">
                {inquiry.selectedRoomId
                  ? `Персонал обрав ${inquiry.selectedUnitName ?? 'конкретний номер'}.`
                  : availabilityNote(inquiry.requestedUnitAvailable)}{' '}
                Вибір номера в запиті не блокує шахматку.
              </p>
              <div className="flex flex-wrap gap-2">
                <Link className="text-sm underline-offset-4 hover:underline" to="/admin/calendar">
                  Відкрити шахматку
                </Link>
              </div>
              <label className="block space-y-1 text-sm">
                <span className="text-muted-foreground">Фільтр категорії</span>
                <select
                  className="h-11 w-full rounded-md border border-border bg-surface px-3 text-sm"
                  value={categoryFilter}
                  onChange={(event) => setCategoryFilter(event.target.value)}
                >
                  <option value="">Усі категорії</option>
                  {[...new Set((availability.data?.items ?? []).map((item) => item.roomTypeId))].map((roomTypeId) => (
                    <option key={roomTypeId} value={roomTypeId}>
                      {categoryNameById.get(roomTypeId) ?? (roomTypeId === inquiry.roomTypeId ? inquiry.categoryName ?? 'Запитана категорія' : 'Категорія')}
                    </option>
                  ))}
                </select>
              </label>
              {availability.isLoading ? <p className="text-sm text-muted-foreground">Перевіряємо вільні номери…</p> : null}
              {availability.isError ? (
                <QueryErrorState error={availability.error} title="Не вдалося перевірити наявність." onRetry={() => void availability.refetch()} />
              ) : null}
              <ul className="space-y-2">
                {(availability.data?.items ?? [])
                  .filter((item) => !categoryFilter || item.roomTypeId === categoryFilter)
                  .map((item) => (
                    <li key={item.id} className="flex flex-col gap-2 rounded-md border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-sm font-medium">{item.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {categoryNameById.get(item.roomTypeId) ?? (item.kind === 'COTTAGE' ? 'Котедж' : 'Номер')} · до {item.maxGuests} дорослих ·{' '}
                          {item.available ? 'вільний на ці дати' : 'зайнятий на ці дати'}
                        </p>
                      </div>
                      {canUpdate && !locked ? (
                        <Button
                          type="button"
                          variant={draft.selectedRoomId === item.id ? 'default' : 'outline'}
                          disabled={!item.available}
                          onClick={() => {
                            setDraft({ ...draft, selectedRoomId: item.id })
                            setDirty(true)
                          }}
                        >
                          {draft.selectedRoomId === item.id ? 'Обрано' : 'Обрати'}
                        </Button>
                      ) : null}
                    </li>
                  ))}
              </ul>
            </section>

            <section className="space-y-3 rounded-md border border-border bg-surface p-4">
              <h2 className="text-base font-medium">Послуги</h2>
              {(inquiry.services ?? []).some((line) => line.status === 'REQUESTED') ? (
                <p className="text-sm text-destructive">Є запити послуг без відповідника в каталозі. Зіставте або виключіть їх перед бронюванням.</p>
              ) : null}
              <ul className="space-y-3">
                {inquiry.services.map((line) => (
                  <li key={line.id || line.requestedName} className="space-y-2 rounded-md border border-border p-3">
                    <p className="text-sm font-medium">{line.requestedName}</p>
                    <p className="text-xs text-muted-foreground">
                      Кількість {line.quantity}
                      {line.chargeBasis ? ` · ${SERVICE_CHARGE_BASIS_LABEL[line.chargeBasis as keyof typeof SERVICE_CHARGE_BASIS_LABEL] ?? line.chargeBasis}` : ''}
                      {line.includedInRate ? ' · входить у тариф' : ''}
                    </p>
                    {line.guestComment ? <p className="text-sm">{line.guestComment}</p> : null}
                    {line.status === 'REQUESTED' && canUpdate && !locked ? (
                      <div className="grid gap-2 sm:grid-cols-2">
                        <select
                          className="h-11 rounded-md border border-border bg-surface px-3 text-sm"
                          defaultValue=""
                          onChange={(event) => {
                            const service = servicesCatalog.data?.find((item) => item.id === event.target.value)
                            if (!service) return
                            void persistServices(
                              inquiry.services.map((item) =>
                                item.id === line.id
                                  ? { ...item, serviceId: service.id, requestedName: service.name, status: 'MATCHED' }
                                  : item,
                              ),
                            )
                          }}
                        >
                          <option value="">Зіставити з каталогом</option>
                          {(servicesCatalog.data ?? []).map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                        </select>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            void persistServices(
                              inquiry.services.map((item) =>
                                item.id === line.id
                                  ? { ...item, status: 'EXCLUDED', exclusionReason: 'Не надаємо або гість відмовився' }
                                  : item,
                              ),
                            )
                          }
                        >
                          Виключити
                        </Button>
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        {line.status === 'MATCHED' ? 'Зіставлено з каталогом' : line.status === 'EXCLUDED' ? `Виключено: ${line.exclusionReason ?? ''}` : 'Потребує перегляду'}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
              {canUpdate && !locked ? (
                <AdminServicePicker
                  catalog={servicesCatalog.data ?? []}
                  status={servicesCatalog.isLoading ? 'loading' : servicesCatalog.isError ? 'error' : 'ready'}
                  error={servicesCatalog.error}
                  onRetry={() => void servicesCatalog.refetch()}
                  selected={selectedServices}
                  saved={[]}
                  onChange={(next) => {
                    const unmatched = inquiry.services.filter((line) => line.status !== 'MATCHED')
                    const matched = next.map((selection) => {
                      const catalog = servicesCatalog.data?.find((item) => item.id === selection.serviceId)
                      const existing = inquiry.services.find((line) => line.serviceId === selection.serviceId)
                      return {
                        id: existing?.id ?? selection.serviceId,
                        serviceId: selection.serviceId,
                        requestedName: catalog?.name ?? existing?.requestedName ?? 'Послуга',
                        quantity: selection.quantity,
                        requestedDate: existing?.requestedDate ?? null,
                        requestedTime: existing?.requestedTime ?? null,
                        quotedUnitPrice: existing?.quotedUnitPrice ?? null,
                        quotedTotalPrice: existing?.quotedTotalPrice ?? null,
                        chargeBasis: catalog?.chargeBasis ?? existing?.chargeBasis ?? null,
                        includedInRate: existing?.includedInRate ?? false,
                        guestComment: existing?.guestComment ?? null,
                        status: 'MATCHED' as const,
                        exclusionReason: null,
                      }
                    })
                    void persistServices([...unmatched, ...matched])
                  }}
                />
              ) : null}
            </section>

            <section className="space-y-3 rounded-md border border-border bg-surface p-4">
              <h2 className="text-base font-medium">Харчування та побажання</h2>
              <Field
                label="Побажання щодо харчування"
                value={draft.mealPreferences}
                disabled={!canUpdate || locked}
                onChange={(value) => edit(setDraft, setDirty, 'mealPreferences', value)}
              />
              {inquiry.mealInclusion ? <p className="text-sm">Харчування в запиті бота: {inquiry.mealInclusion}</p> : null}
              <label className="block space-y-1 text-sm">
                <span className="text-muted-foreground">Особливі побажання</span>
                <Textarea
                  value={draft.specialRequests}
                  disabled={!canUpdate || locked}
                  onChange={(event) => edit(setDraft, setDirty, 'specialRequests', event.target.value)}
                />
              </label>
              {inquiry.earlyCheckInRequested ? <p className="text-sm">Гість просив ранній заїзд.</p> : null}
              {inquiry.lateCheckOutRequested ? <p className="text-sm">Гість просив пізній виїзд.</p> : null}
            </section>

            <section className="space-y-3 rounded-md border border-border bg-surface p-4">
              <h2 className="text-base font-medium">Коментарі</h2>
              <p className="text-sm">{inquiry.comment ?? 'Гість не залишив коментар.'}</p>
              <label className="block space-y-1 text-sm">
                <span className="text-muted-foreground">Нотатки персоналу</span>
                <Textarea
                  value={draft.staffNotes}
                  disabled={!canUpdate || locked}
                  onChange={(event) => edit(setDraft, setDirty, 'staffNotes', event.target.value)}
                />
              </label>
            </section>

            <section className="space-y-3 rounded-md border border-border bg-surface p-4">
              <h2 className="text-base font-medium">Історія</h2>
              {inquiry.events.length === 0 ? <p className="text-sm text-muted-foreground">Подій ще немає.</p> : null}
              <ol className="space-y-2">
                {inquiry.events.map((event) => (
                  <li key={event.id} className="text-sm">
                    <span className="font-medium">{eventLabel(event.kind)}</span>
                    <span className="text-muted-foreground"> · {formatDateTimeKyiv(event.createdAt)}</span>
                    {event.changedFields.length > 0 ? (
                      <div className="text-xs text-muted-foreground">
                        Змінено: {event.changedFields.map(inquiryFieldLabel).join(', ')}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <aside className="space-y-4 xl:sticky xl:top-4 xl:self-start">
            <section className="space-y-3 rounded-md border border-border bg-surface p-4">
              <h2 className="text-base font-medium">Підсумок</h2>
              <Summary label="Номер" value={assignedUnitName(inquiry) ?? 'Не обрано'} />
              <Summary label="Дати" value={`${formatDate(inquiry.checkin)} — ${formatDate(inquiry.checkout)}`} />
              <Summary label="Ночей" value={String(stayNights(inquiry.checkin, inquiry.checkout))} />
              <Summary label="Гості" value={`${inquiry.adults} дор. · ${inquiry.children} діт.`} />
              <Summary label="Пропозиція бота" value={inquiry.quotedTotalPrice ? formatMoneyAmount(inquiry.quotedTotalPrice) : 'Немає'} />
              {quote.data ? (
                <>
                  <Summary label="Поточний розрахунок" value={formatMoneyAmount(quote.data.currentTotal)} />
                  {quote.data.quote.rooms[0]?.nights.map((night) => (
                    <Summary key={night.date} label={formatDate(night.date)} value={formatMoneyAmount(night.price)} />
                  ))}
                  <Summary label="Послуги" value={formatMoneyAmount(quote.data.quote.price.servicesTotal)} />
                  <Summary label="Знижка" value={formatMoneyAmount(quote.data.quote.price.discountAmount)} />
                  {quote.data.priceChanged ? (
                    <p className="text-sm text-destructive">Поточна ціна відрізняється від пропозиції бота. Підтвердіть різницю перед бронюванням.</p>
                  ) : null}
                </>
              ) : unitId ? null : (
                <p className="text-sm text-muted-foreground">Оберіть номер, щоб порахувати актуальну ціну.</p>
              )}
              {quote.isError ? <p className="text-sm text-destructive">{errorMessage(quote.error)}</p> : null}
              <Field
                label="Промокод"
                value={draft.quotedPromoCode}
                disabled={!canUpdate || locked}
                onChange={(value) => edit(setDraft, setDirty, 'quotedPromoCode', value)}
              />
              {quote.data?.priceChanged ? (
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" checked={acceptPriceChange} onChange={(event) => setAcceptPriceChange(event.target.checked)} />
                  Підтверджую актуальну ціну замість пропозиції бота
                </label>
              ) : null}
            </section>

            {canUpdate ? (
              <section className="space-y-2 rounded-md border border-border bg-surface p-4">
                {!inquiry.processingStartedAt && !locked ? (
                  <Button type="button" variant="outline" onClick={() => void save.mutateAsync({ processingStarted: true, expectedUpdatedAt: inquiry.updatedAt })}>
                    Почати обробку
                  </Button>
                ) : null}
                {!locked ? (
                  <Button type="button" loading={save.isPending} onClick={() => void persist()}>
                    Зберегти запит
                  </Button>
                ) : null}
                {inquiry.requiresReview && !locked ? (
                  <Button type="button" variant="outline" onClick={() => void save.mutateAsync({ requiresReview: false, expectedUpdatedAt: inquiry.updatedAt })}>
                    Позначити переглянутим
                  </Button>
                ) : null}
                {canCreate && !inquiry.bookingId && inquiry.status === 'OPEN' ? (
                  <Button
                    type="button"
                    loading={convert.isPending}
                    disabled={!unitId || convert.isPending || (quote.data?.priceChanged === true && !acceptPriceChange)}
                    onClick={() =>
                      void convert.mutateAsync({
                        acceptPriceChange,
                        status: 'PENDING',
                        promoCode: draft.quotedPromoCode || undefined,
                      }).then((booking) => navigate(`/admin/bookings/${booking.id}`))
                    }
                  >
                    Створити бронювання
                  </Button>
                ) : null}
                {!inquiry.bookingId ? (
                  <Button
                    type="button"
                    variant="outline"
                    loading={reserve.isPending}
                    disabled={!unitId || reserve.isPending}
                    onClick={() => reserve.mutate()}
                  >
                    Створити попереднє бронювання
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  loading={update.isPending}
                  onClick={() => {
                    if (dirty && !window.confirm('Є незбережені зміни. Закрити запит без збереження?')) return
                    update.mutate(inquiry.status === 'OPEN' ? 'CLOSED' : 'OPEN')
                  }}
                >
                  {inquiry.status === 'OPEN' ? 'Закрити запит' : 'Відкрити знову'}
                </Button>
                {save.isError ? <p className="text-sm text-destructive">{errorMessage(save.error)}</p> : null}
                {convert.isError ? <p className="text-sm text-destructive">{errorMessage(convert.error)}</p> : null}
                {reserve.isError ? <p className="text-sm text-destructive">{errorMessage(reserve.error)}</p> : null}
                {update.isError ? <p className="text-sm text-destructive">{errorMessage(update.error)}</p> : null}
                {!unitId && !inquiry.bookingId ? (
                  <p className="text-xs text-muted-foreground">Щоб створити бронювання або резерв, оберіть конкретний номер.</p>
                ) : null}
              </section>
            ) : null}
          </aside>
        </div>
      ) : null}
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  disabled,
  type = 'text',
}: {
  label: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  type?: string
}) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <Input type={type} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
    </label>
  )
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  )
}

function draftFrom(inquiry: Inquiry): Draft {
  return {
    guestName: inquiry.guest.name,
    guestPhone: inquiry.guest.phone ?? '',
    guestEmail: inquiry.guest.email ?? '',
    checkin: inquiry.checkin,
    checkout: inquiry.checkout,
    adults: String(inquiry.adults),
    children: String(inquiry.children),
    childAges: inquiry.childAges?.join(', ') ?? '',
    staffNotes: inquiry.staffNotes ?? '',
    mealPreferences: inquiry.mealPreferences ?? '',
    specialRequests: inquiry.specialRequests ?? '',
    estimatedArrivalTime: inquiry.estimatedArrivalTime ?? '',
    quotedPromoCode: inquiry.quotedPromoCode ?? '',
    selectedRoomId: assignedUnitId(inquiry) ?? '',
  }
}

function edit(
  setDraft: (updater: (current: Draft | null) => Draft | null) => void,
  setDirty: (value: boolean) => void,
  key: keyof Draft,
  value: string,
) {
  setDraft((current) => (current ? { ...current, [key]: value } : current))
  setDirty(true)
}

function parseAges(value: string, children: number) {
  const trimmed = value.trim()
  if (!trimmed) return null
  const ages = trimmed.split(/[,\s]+/).map((item) => Number(item))
  if (ages.length !== children || ages.some((age) => !Number.isInteger(age))) return null
  return ages
}

function eventLabel(kind: string) {
  if (kind === 'inquiry.created') return 'Запит створено'
  if (kind === 'inquiry.guest_revised') return 'Гість оновив запит'
  if (kind === 'inquiry.staff_updated') return 'Персонал змінив дані'
  if (kind === 'inquiry.services_updated') return 'Оновлено послуги'
  if (kind === 'inquiry.status_changed') return 'Змінено статус'
  return 'Подія запиту'
}

function inquiryFieldLabel(field: string) {
  const labels: Record<string, string> = {
    guestName: 'імʼя',
    guestPhone: 'телефон',
    guestEmail: 'email',
    checkin: 'заїзд',
    checkout: 'виїзд',
    adults: 'дорослі',
    children: 'діти',
    childAges: 'вік дітей',
    unitId: 'номер гостя',
    selectedRoomId: 'обраний номер',
    roomTypeId: 'категорія',
    comment: 'коментар',
    staffNotes: 'нотатки персоналу',
    mealPreferences: 'харчування',
    specialRequests: 'особливі побажання',
    estimatedArrivalTime: 'час заїзду',
    quotedPromoCode: 'промокод',
    processingStartedAt: 'початок обробки',
    requiresReview: 'перегляд',
    services: 'послуги',
  }
  return labels[field] ?? 'дані запиту'
}

function emptyInquiry(): Inquiry {
  return {
    id: '',
    status: 'OPEN',
    source: 'INSTAGRAM',
    externalId: '',
    unitId: null,
    unitName: null,
    selectedRoomId: null,
    selectedUnitName: null,
    roomTypeId: null,
    categoryName: null,
    requestedCategoryName: null,
    requestedAccommodationName: null,
    checkin: '',
    checkout: '',
    adults: 1,
    children: 0,
    childAges: null,
    guest: { name: '', phone: null, email: null, externalRef: null },
    comment: null,
    staffNotes: null,
    guestReadiness: null,
    processing: 'NEW',
    requiresReview: false,
    processingStartedAt: null,
    quotedNightlyPrice: null,
    quotedTotalPrice: null,
    quotedAccommodationSubtotal: null,
    quotedServicesSubtotal: null,
    quotedDiscountAmount: null,
    quotedPromoCode: null,
    currency: 'UAH',
    mealInclusion: null,
    mealPreferences: null,
    estimatedArrivalTime: null,
    specialRequests: null,
    earlyCheckInRequested: null,
    lateCheckOutRequested: null,
    requestedUnitAvailable: null,
    bookingCreated: false,
    bookingId: null,
    sourceRevision: 1,
    originalSnapshot: null,
    latestGuestSnapshot: null,
    services: [],
    events: [],
    createdAt: '',
    updatedAt: '',
    guestUpdatedAt: null,
  }
}
