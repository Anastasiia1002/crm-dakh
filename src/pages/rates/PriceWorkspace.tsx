import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { Link, useBlocker } from 'react-router-dom'
import { toast } from 'sonner'
import { listAllRoomTypes } from '@/api/accommodations'
import { DateRangePicker } from '@/components/dates/DateRangePicker'
import { UnitMultiSelect } from '@/components/rates/UnitMultiSelect'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { PageHeader } from '@/components/ui/page-header'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAuth } from '@/hooks/useAuth'
import { useAllAdminRooms, useApplyPriceWorkspace, usePreviewPriceWorkspace } from '@/hooks/useHotel'
import { unitDisplayTitle } from '@/lib/accommodation-labels'
import { ApiError } from '@/lib/api-error'
import { todayIso } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import { formatDate, formatMoneyAmount, normalizeMoneyString } from '@/lib/format'
import { hasPermission } from '@/lib/permissions'
import {
  inclusiveNightCount,
  PRICE_PERIOD_PRESETS,
  pricePeriodRange,
  type PricePeriodPresetId,
} from '@/lib/price-nights'
import {
  emptyPriceWorkspaceForm,
  PRICE_WORKSPACE_PERIOD_PLACEHOLDER,
  PRICE_WORKSPACE_UNITS_PLACEHOLDER,
} from '@/lib/price-workspace-form'
import { CATALOG_STALE_TIME } from '@/lib/queryClient'
import { canManageRates } from '@/lib/roles'
import { usePreserveEdits } from '@/lib/unsaved-work'
import type { PriceWorkspacePreview } from '@/types'

const WEEKDAY_FIELDS = [
  { id: 0, label: 'Понеділок' },
  { id: 1, label: 'Вівторок' },
  { id: 2, label: 'Середа' },
  { id: 3, label: 'Четвер' },
  { id: 4, label: 'Пʼятниця' },
  { id: 5, label: 'Субота' },
  { id: 6, label: 'Неділя' },
] as const

export function PriceWorkspace({
  onBack,
  onSaved,
}: {
  onBack?: () => void
  onSaved?: () => void
}) {
  const { user } = useAuth()
  const canRead = hasPermission(user, 'pricing.read')
  const canWrite = canManageRates(user)
  const canOpenBooking = hasPermission(user, 'bookings.read')
  const rooms = useAllAdminRooms({}, { enabled: canRead })
  const types = useQuery({
    queryKey: ['admin-room-types-all', { active: undefined }],
    queryFn: ({ signal }) => listAllRoomTypes({}, signal),
    enabled: canRead,
    staleTime: CATALOG_STALE_TIME,
  })
  const [form, setForm] = useState(() => emptyPriceWorkspaceForm())
  const [preview, setPreview] = useState<PriceWorkspacePreview | null>(null)
  const [leaveConfirm, setLeaveConfirm] = useState(false)
  const previewMutation = usePreviewPriceWorkspace()
  const applyMutation = useApplyPriceWorkspace()
  const saving = applyMutation.isPending || previewMutation.isPending
  const dirty =
    form.preset !== '' ||
    form.roomIds.length > 0 ||
    form.firstNight !== '' ||
    form.lastNight !== '' ||
    form.price !== '' ||
    form.byWeekday ||
    form.weekdayPrices.some((value) => value !== '') ||
    form.unitQuery !== ''
  const blocker = useBlocker(dirty && !saving)
  usePreserveEdits(dirty)

  useEffect(() => {
    if (!dirty) return
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [dirty])

  function requestBack() {
    if (dirty) {
      setLeaveConfirm(true)
      return
    }
    onBack?.()
  }

  const selectedUnits = useMemo(
    () => (rooms.data ?? []).filter((room) => form.roomIds.includes(room.id)),
    [rooms.data, form.roomIds],
  )
  const typeName = (roomTypeId: string) => types.data?.find((type) => type.id === roomTypeId)?.name
  const nightCount = inclusiveNightCount(form.firstNight, form.lastNight)
  const today = todayIso()

  function patchForm(next: Partial<typeof form>) {
    setForm((current) => ({ ...current, ...next }))
  }

  function resetForm() {
    setForm((current) => emptyPriceWorkspaceForm(current.pickerEpoch + 1))
    setPreview(null)
  }

  function applyPreset(next: PricePeriodPresetId) {
    const nextRange = pricePeriodRange(next)
    patchForm({
      preset: next,
      firstNight: nextRange.firstNight,
      lastNight: nextRange.lastNight,
      formError: null,
    })
    setPreview(null)
  }

  function workspaceBody(
    replaceOverlaps = false,
    previewToken?: string,
    acknowledgeAffectedBookings?: boolean,
  ) {
    const weekday = form.byWeekday ? form.weekdayPrices.map((value) => normalizeMoneyString(value) ?? '') : undefined
    return {
      roomIds: form.roomIds,
      firstNight: form.firstNight,
      lastNight: form.lastNight,
      price: form.byWeekday ? undefined : (normalizeMoneyString(form.price) ?? ''),
      byWeekday: form.byWeekday,
      weekdayPrices: weekday,
      replaceOverlaps,
      previewToken,
      acknowledgeAffectedBookings,
    }
  }

  function validateForm() {
    if (!rooms.isSuccess || !types.isSuccess) {
      return 'Список розміщень завантажено не повністю. Збереження скасовано.'
    }
    if (form.roomIds.length === 0) return 'Оберіть номер або будиночок'
    if (!form.firstNight || !form.lastNight) return 'Оберіть період'
    if (nightCount < 1) return 'Остання ніч має бути не раніше за першу'
    if (form.firstNight < today) return 'Не можна змінювати ціни за минулі ночі'
    const body = workspaceBody(false, preview?.previewToken)
    if (!form.byWeekday && !body.price) return 'Вкажіть ціну за ніч у гривнях'
    if (form.byWeekday && body.weekdayPrices?.some((value) => !value)) {
      return 'Вкажіть сім сум з понеділка по неділю'
    }
    return null
  }

  async function runPreview(): Promise<PriceWorkspacePreview | null> {
    if (saving) return null
    const error = validateForm()
    if (error) {
      patchForm({ formError: error })
      toast.error(error)
      return null
    }
    try {
      const result = await previewMutation.mutateAsync(workspaceBody(false, preview?.previewToken))
      setPreview(result)
      patchForm({ formError: null })
      if (result.needsReplace) patchForm({ confirmReplace: true })
      if (result.requiresBookingAck) patchForm({ confirmBookings: true })
      return result
    } catch (caught) {
      const message = workspaceError(caught)
      patchForm({ formError: message })
      toast.error(message)
      return null
    }
  }

  async function save(
    replaceOverlaps: boolean,
    previewToken = preview?.previewToken,
    acknowledgeAffectedBookings = Boolean(preview?.requiresBookingAck),
  ) {
    if (!canWrite) {
      toast.error('Недостатньо прав для цієї дії')
      return
    }
    if (applyMutation.isPending) return
    if (!previewToken) {
      toast.error('Спочатку перегляньте зміни')
      return
    }
    try {
      const result = await applyMutation.mutateAsync(
        workspaceBody(replaceOverlaps, previewToken, acknowledgeAffectedBookings),
      )
      toast.success(savedCopy(result))
      resetForm()
      onSaved?.()
    } catch (error) {
      if (error instanceof ApiError && (error.code === 'PRICE_PREVIEW_STALE' || error.code === 'PRICE_BOOKINGS_NEED_ACK')) {
        const refreshed = await runPreview()
        if (refreshed?.requiresBookingAck) {
          toast.error('З’явились нові бронювання. Перегляньте список і підтвердіть ще раз.')
        } else {
          toast.error(workspaceError(error))
        }
        return
      }
      const message = workspaceError(error)
      patchForm({ formError: message, confirmReplace: false, confirmBookings: false })
      toast.error(message)
    }
  }

  return (
    <section className="space-y-6">
      <PageHeader
        title="Змінити ціни"
        description="Збережена ціна одразу діє для нових бронювань обраних номерів і будиночків. Уже створені бронювання зберігають свої суми."
        actions={
          onBack ? (
            <Button type="button" variant="outline" onClick={requestBack}>
              Поточні ціни
            </Button>
          ) : null
        }
      />

      <Field label="Оберіть період, на який встановлюємо ціни" error={form.formError && !form.preset && !form.firstNight ? form.formError : undefined}>
        <Select
          value={form.preset || undefined}
          onValueChange={(value: PricePeriodPresetId) => applyPreset(value)}
        >
          <SelectTrigger aria-invalid={!form.preset && !form.firstNight && Boolean(form.formError)}>
            <SelectValue placeholder={PRICE_WORKSPACE_PERIOD_PLACEHOLDER} />
          </SelectTrigger>
          <SelectContent>
            {PRICE_PERIOD_PRESETS.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <Field label="Номери та будиночки">
        <UnitMultiSelect
          rooms={rooms.data ?? []}
          roomTypes={types.data ?? []}
          value={form.roomIds}
          loading={rooms.isLoading || types.isLoading}
          error={rooms.isError || types.isError}
          placeholder={PRICE_WORKSPACE_UNITS_PLACEHOLDER}
          query={form.unitQuery}
          resetKey={form.pickerEpoch}
          onQueryChange={(unitQuery) => patchForm({ unitQuery })}
          onChange={(roomIds) => {
            patchForm({ roomIds, formError: null })
            setPreview(null)
          }}
        />
      </Field>

      {selectedUnits.length > 0 ? (
        <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm">
          Будуть змінені: {selectedUnits.map((unit) => unitDisplayTitle(unit, typeName(unit.roomTypeId))).join(', ')}.
        </p>
      ) : null}

      <Field label="Період" hint="Перший клік — перша ніч, другий — остання. Минулі ночі недоступні.">
        <DateRangePicker
          start={form.firstNight}
          end={form.lastNight}
          allowPast={false}
          minDate={today}
          placeholder={PRICE_WORKSPACE_PERIOD_PLACEHOLDER}
          resetKey={form.pickerEpoch}
          invalid={Boolean(form.formError && (!form.firstNight || !form.lastNight))}
          onChange={({ start, end }) => {
            patchForm({ firstNight: start, lastNight: end, preset: '', formError: null })
            setPreview(null)
          }}
        />
      </Field>
      <p className="text-sm text-muted-foreground">
        {nightCount > 0 ? `Буде змінено ${nightCount} ${nightsWord(nightCount)}.` : 'Вкажіть включні дати ночей.'}
      </p>

      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={form.byWeekday}
          onCheckedChange={(value) => {
            patchForm({ byWeekday: value === true, formError: null })
            setPreview(null)
          }}
        />
        Окремі ціни з понеділка по неділю
      </label>

      {form.byWeekday ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {WEEKDAY_FIELDS.map((day) => (
            <Field key={day.id} label={`${day.label}, грн`}>
              <Input
                inputMode="decimal"
                value={form.weekdayPrices[day.id]}
                onChange={(event) => {
                  const weekdayPrices = [...form.weekdayPrices]
                  weekdayPrices[day.id] = event.target.value
                  patchForm({ weekdayPrices, formError: null })
                  setPreview(null)
                }}
              />
            </Field>
          ))}
        </div>
      ) : (
        <Field label="Ціна (грн)" hint="Вкажіть одну ціну за кожну ніч періоду">
          <Input
            inputMode="decimal"
            value={form.price}
            onChange={(event) => {
              patchForm({ price: event.target.value, formError: null })
              setPreview(null)
            }}
          />
        </Field>
      )}

      {form.formError ? <p className="text-sm text-destructive">{form.formError}</p> : null}

      {preview && !preview.needsReplace && !preview.requiresBookingAck ? (
        <div className="space-y-2 text-sm">
          <p>
            {preview.nightCount} {nightsWord(preview.nightCount)} · без заміни наявних періодів для обраних одиниць.
          </p>
          <PreviewNights preview={preview} />
        </div>
      ) : null}

      {preview?.requiresBookingAck ? (
        <div className="space-y-2 rounded-md border border-border px-3 py-3 text-sm">
          <p>
            На обрані ночі вже є {preview.affectedBookings.length}{' '}
            {bookingsWord(preview.affectedBookings.length)}. Їхні збережені суми не зміняться.
          </p>
          <AffectedBookingLinks bookings={preview.affectedBookings} canOpen={canOpenBooking} />
        </div>
      ) : null}

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => void runPreview()} disabled={saving}>
          Переглянути
        </Button>
        <Button
          type="button"
          disabled={!canWrite || saving}
          onClick={() => {
            if (saving) return
            void (async () => {
              if (preview?.requiresBookingAck) {
                patchForm({ confirmBookings: true })
                return
              }
              if (preview && !preview.needsReplace) {
                await save(false, preview.previewToken, false)
                return
              }
              if (preview?.needsReplace) {
                patchForm({ confirmReplace: true })
                return
              }
              const result = await runPreview()
              if (result?.requiresBookingAck) return
              if (result && !result.needsReplace) await save(false, result.previewToken, false)
            })()
          }}
        >
          Зберегти
        </Button>
      </div>

      <ConfirmDialog
        open={form.confirmReplace}
        title="Замінити наявні ціни?"
        description={replaceCopy(preview)}
        confirmLabel="Замінити"
        pending={applyMutation.isPending}
        onOpenChange={(open) => {
          if (!open) patchForm({ confirmReplace: false })
        }}
        onConfirm={() => {
          if (preview?.requiresBookingAck) {
            patchForm({ confirmReplace: false, confirmBookings: true })
            return
          }
          void save(true, preview?.previewToken, false)
        }}
      />
      <ConfirmDialog
        open={form.confirmBookings}
        title="Є бронювання на ці ночі"
        description={bookingAckCopy(preview)}
        confirmLabel="Зберегти нові ціни"
        pending={applyMutation.isPending}
        onOpenChange={(open) => {
          if (!open) patchForm({ confirmBookings: false })
        }}
        onConfirm={() => {
          void save(Boolean(preview?.needsReplace), preview?.previewToken, true)
        }}
      />
      <ConfirmDialog
        open={leaveConfirm || blocker.state === 'blocked'}
        title="Є незбережені зміни"
        description="Якщо піти зараз, зміни цін не збережуться."
        confirmLabel="Вийти без збереження"
        onOpenChange={(open) => {
          if (open) return
          setLeaveConfirm(false)
          if (blocker.state === 'blocked') blocker.reset()
        }}
        onConfirm={() => {
          setLeaveConfirm(false)
          if (blocker.state === 'blocked') blocker.proceed()
          else onBack?.()
        }}
      />
    </section>
  )
}

function PreviewNights({ preview }: { preview: PriceWorkspacePreview }) {
  return (
    <ul className="space-y-1 text-xs text-muted-foreground">
      {preview.units.map((unit) => (
        <li key={unit.roomId}>
          {unit.name ?? unit.number}:{' '}
          {unit.nights
            .slice(0, 7)
            .map(
              (night) =>
                `${formatDate(night.date)} ${night.oldPrice ? formatMoneyAmount(night.oldPrice) : '—'}/${formatMoneyAmount(night.newPrice)}`,
            )
            .join('; ')}
        </li>
      ))}
    </ul>
  )
}

function AffectedBookingLinks({
  bookings,
  canOpen,
}: {
  bookings: PriceWorkspacePreview['affectedBookings']
  canOpen: boolean
}) {
  const unique = [...new Map(bookings.map((row) => [row.id, row])).values()]
  return (
    <ul className="space-y-1">
      {unique.map((booking) => (
        <li key={booking.id}>
          {canOpen ? (
            <Link className="underline" to={`/admin/bookings/${booking.id}`}>
              {booking.guestName || 'Бронювання'} · {formatDate(booking.checkIn)} — {formatDate(booking.checkOut)}
            </Link>
          ) : (
            <span>
              {booking.guestName || 'Бронювання'} · {formatDate(booking.checkIn)} — {formatDate(booking.checkOut)}
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

function replaceCopy(preview: PriceWorkspacePreview | null) {
  if (!preview) return ''
  const units = preview.units.map((unit) => unit.name ?? unit.number).join(', ')
  const overlaps = preview.overlaps
    .map((row) => `${formatDate(row.startDate)} — ${formatDate(row.lastNight)} (${formatMoneyAmount(row.price)})`)
    .join('; ')
  return `Одиниці: ${units}. Перетин: ${overlaps || 'немає збережених цін одиниці'}. Нова ціна покриє ${preview.nightCount} ${nightsWord(preview.nightCount)}.`
}

function bookingAckCopy(preview: PriceWorkspacePreview | null) {
  if (!preview) return ''
  return `Збережені суми в ${preview.affectedBookings.length} ${bookingsWord(preview.affectedBookings.length)} залишаться без змін. Нові бронювання підуть за новою ціною.`
}

function savedCopy(result: PriceWorkspacePreview) {
  const units = result.units.map((unit) => unit.name ?? unit.number).join(', ')
  return `Ціни діють для ${units} з ${formatDate(result.firstNight)} по ${formatDate(result.lastNight)}.`
}

function nightsWord(count: number) {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return 'ніч'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'ночі'
  return 'ночей'
}

function bookingsWord(count: number) {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return 'бронювання'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'бронювання'
  return 'бронювань'
}

function workspaceError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 403) return 'Недостатньо прав для цієї дії'
    if (error.code === 'ROOM_PRICE_OVERLAP') {
      return 'Період перетинається з наявною ціною. Перегляньте дати перед заміною.'
    }
    if (error.code === 'PRICE_PREVIEW_STALE') {
      return 'Каталог змінився після перегляду. Оновіть перегляд перед збереженням.'
    }
    if (error.code === 'PRICE_BOOKINGS_NEED_ACK') {
      return 'На обрані ночі вже є бронювання. Підтвердіть, що їхні суми залишаться без змін.'
    }
    if (error.code === 'PRICE_NIGHT_IN_PAST') {
      return 'Не можна змінювати ціни за минулі ночі.'
    }
    if (error.code === 'RATE_PLAN_AMBIGUOUS') {
      return 'Кілька комерційних тарифів підходять. Ціни не записано.'
    }
    if (error.code === 'RATE_PLAN_TEST_ONLY' || error.code === 'RATE_PLAN_MISSING') {
      return error.message || 'Немає однозначного комерційного тарифу для запису цін.'
    }
    if (error.details?.length) return error.details.join('. ')
    if (error.message) return error.message
  }
  return errorMessage(error)
}
