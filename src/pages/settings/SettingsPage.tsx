import { zodResolver } from '@hookform/resolvers/zod'
import { useCallback, useEffect, useState } from 'react'
import { useBlocker, useSearchParams } from 'react-router-dom'
import { Controller, useForm, type FieldValues, type Path, type UseFormReturn } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Pagination } from '@/components/ui/pagination'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { PageHeader } from '@/components/ui/page-header'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { hasPermission } from '@/lib/permissions'
import { AccessDenied } from '@/components/ui/access-denied'
import { EmptyState, LoadingState, SectionHeading } from '@/components/ui/states'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/hooks/useAuth'
import { EmailTemplatesPanel } from '@/pages/settings/EmailTemplatesPage'
import {
  useAdminCancellationPolicies,
  useCreateAdminCancellationPolicy,
  useHotelBookingSettings,
  useHotelSettings,
  useUpdateAdminCancellationPolicy,
  useUpdateHotelBookingSettings,
  useUpdateHotelSettings,
} from '@/hooks/useHotel'
import { ApiError } from '@/lib/api-error'
import { errorMessage } from '@/lib/errors'
import {
  formatMoneyAmount,
  formatPercentAmount,
  normalizeMoneyString,
  normalizePercentString,
  percentExceedsHundred,
} from '@/lib/format'
import { canManageRates } from '@/lib/roles'
import { readableReservationMinutes } from '@/lib/reservation-hold'
import type { CancellationPolicy, HotelBookingSettings, HotelBookingSettingsUpdate, HotelSettings, HotelSettingsUpdate } from '@/types'

const timeField = z
  .string()
  .refine((value) => value.trim() === '' || /^([01]\d|2[0-3]):[0-5]\d/.test(value.trim()), 'Час має бути у форматі ГГ:хх')

const optionalInt = (min: number, message: string) =>
  z.string().refine((value) => {
    const trimmed = value.trim()
    if (!trimmed) return true
    return /^\d+$/.test(trimmed) && Number(trimmed) >= min
  }, message)

const hotelSchema = z.object({
  name: z.string().trim().min(1, 'Вкажіть назву').max(200, 'Назва задовга'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Вкажіть slug')
    .max(80, 'Slug задовгий')
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Лише малі латинські літери, цифри та дефіси'),
  description: z.string().max(4000, 'Опис задовгий'),
  email: z
    .string()
    .max(320, 'Електронна пошта задовга')
    .refine((value) => value.trim() === '' || z.string().email().safeParse(value.trim()).success, 'Вкажіть коректну електронну пошту'),
  contactInboxEmail: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Вкажіть електронну пошту')
    .max(320, 'Електронна пошта задовга')
    .email('Вкажіть коректну електронну пошту'),
  phone: z
    .string()
    .max(40, 'Телефон задовгий')
    .refine((value) => value.trim() === '' || /^[+0-9()\-\s]{7,40}$/.test(value.trim()), 'Вкажіть коректний телефон'),
  phoneSecondary: z
    .string()
    .max(40, 'Телефон задовгий')
    .refine((value) => value.trim() === '' || /^[+0-9()\-\s]{7,40}$/.test(value.trim()), 'Вкажіть коректний телефон'),
  address: z.string().max(300, 'Адреса задовга'),
  city: z.string().max(120, 'Місто задовге'),
  country: z.string().max(120, 'Країна задовга'),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, 'Код валюти з 3 літер'),
  timezone: z.string().trim().min(1, 'Вкажіть часовий пояс').max(100, 'Часовий пояс задовгий'),
  checkInTime: timeField,
  checkOutTime: timeField,
  receptionHours: z.string().max(200, 'Години роботи задовгі'),
  instagramUrl: optionalPublicUrl(['https:']),
  facebookUrl: optionalPublicUrl(['https:']),
  telegramUrl: optionalPublicUrl(['https:']),
  viberUrl: optionalPublicUrl(['https:', 'viber:']),
  whatsappUrl: optionalPublicUrl(['https:']),
})

function optionalPublicUrl(protocols: readonly string[]) {
  return z.string().max(300, 'Посилання задовге').refine((value) => {
    const trimmed = value.trim()
    if (!trimmed) return true
    try {
      const parsed = new URL(trimmed)
      return protocols.includes(parsed.protocol) && !parsed.username && !parsed.password
    } catch {
      return false
    }
  }, 'Вкажіть безпечне публічне посилання')
}

const bookingSchema = z
  .object({
    minAdvanceHours: z.number({ invalid_type_error: 'Вкажіть число' }).int().min(0, 'Має бути не менше 0'),
    maxAdvanceDays: optionalInt(1, 'Має бути цілим числом від 1 або порожнім'),
    defaultMinStay: z.number({ invalid_type_error: 'Вкажіть число' }).int().min(1, 'Має бути не менше 1'),
    defaultMaxStay: optionalInt(1, 'Має бути цілим числом від 1 або порожнім'),
    allowSameDayBooking: z.boolean(),
    allowCancellation: z.boolean(),
    cancellationHours: optionalInt(0, 'Має бути цілим числом від 0 або порожнім'),
    instagramReservationMinutes: z.string().refine((value) => {
      const trimmed = value.trim()
      if (!trimmed) return true
      return /^\d+$/.test(trimmed) && Number(trimmed) >= 1 && Number(trimmed) <= 10080
    }, 'Вкажіть ціле число хвилин від 1 до 10080 або залиште порожнім'),
  })
  .superRefine((value, ctx) => {
    const maxStay = blankToNull(value.defaultMaxStay)
    if (maxStay !== null && maxStay < value.defaultMinStay) {
      ctx.addIssue({
        code: 'custom',
        path: ['defaultMaxStay'],
        message: 'Максимум ночей не може бути меншим за мінімум',
      })
    }
  })

type HotelFormValues = z.infer<typeof hotelSchema>
type BookingFormValues = z.infer<typeof bookingSchema>

const POLICY_PAGE_SIZE = 20
const MONEY_RE = /^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/
const PERCENT_RE = /^(?:0|[1-9]\d{0,2})(?:\.\d{1,2})?$/

const SETTINGS_TABS = [
  { id: 'general', label: 'Загальні' },
  { id: 'booking', label: 'Бронювання' },
  { id: 'email', label: 'Шаблони листів' },
  { id: 'integrations', label: 'Інтеграції' },
] as const

type SettingsTab = (typeof SETTINGS_TABS)[number]['id']

function parseSettingsTab(value: string | null): SettingsTab {
  return SETTINGS_TABS.some((tab) => tab.id === value) ? (value as SettingsTab) : 'general'
}

export function SettingsPage() {
  const { user } = useAuth()
  const canRead = hasPermission(user, 'settings.read')
  const canEdit = hasPermission(user, 'settings.update')
  const canEditPolicies = canManageRates(user)
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab')
  const tab = parseSettingsTab(requestedTab)
  const hotel = useHotelSettings({ enabled: canRead && (tab === 'general' || tab === 'integrations') })
  const booking = useHotelBookingSettings({ enabled: canRead && tab === 'booking' })
  const [policyPage, setPolicyPage] = useState(1)
  const policies = useAdminCancellationPolicies({ page: policyPage, limit: POLICY_PAGE_SIZE }, { enabled: canRead && tab === 'booking' })
  const [editing, setEditing] = useState<CancellationPolicy | 'new' | null>(null)
  const [hotelDirty, setHotelDirty] = useState(false)
  const [bookingDirty, setBookingDirty] = useState(false)
  const [emailDirty, setEmailDirty] = useState(false)
  const onHotelDirty = useCallback((dirty: boolean) => setHotelDirty(dirty), [])
  const onBookingDirty = useCallback((dirty: boolean) => setBookingDirty(dirty), [])
  const onEmailDirty = useCallback((dirty: boolean) => setEmailDirty(dirty), [])
  const sectionDirty =
    (tab === 'general' && hotelDirty) ||
    (tab === 'booking' && (bookingDirty || editing !== null)) ||
    (tab === 'email' && emailDirty)
  const blocker = useBlocker(canRead && sectionDirty)

  useEffect(() => {
    if (requestedTab === tab) return
    const next = new URLSearchParams(searchParams)
    next.set('tab', tab)
    setSearchParams(next, { replace: true })
  }, [requestedTab, searchParams, setSearchParams, tab])

  useEffect(() => {
    if (!sectionDirty) return
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [sectionDirty])

  function onTabChange(next: string) {
    if (next === tab) return
    const params = new URLSearchParams(searchParams)
    params.set('tab', next)
    setSearchParams(params)
  }

  if (!canRead) {
    return <AccessDenied detail="Налаштування готелю доступні співробітникам із правом перегляду налаштувань." />
  }

  return (
    <div className={tab === 'email' ? 'w-full max-w-[88rem] min-w-0 space-y-6' : 'max-w-3xl space-y-6'}>
      <PageHeader
        title="Налаштування"
        description="Кожен розділ зберігається окремо. Помилки форми лишаються в полях після невдалого збереження."
      />
      <Tabs value={tab} onValueChange={onTabChange}>
        <TabsList aria-label="Розділи налаштувань">
          {SETTINGS_TABS.map((item) => (
            <TabsTrigger key={item.id} value={item.id}>
              {item.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {tab === 'general' && !hotel.data && hotel.isLoading ? <LoadingState /> : null}
      {tab === 'general' && hotel.isError ? <LoadError onRetry={() => void hotel.refetch()} /> : null}
      {tab === 'general' && hotel.data ? <HotelForm hotel={hotel.data} canEdit={canEdit} onDirtyChange={onHotelDirty} /> : null}
      {tab === 'booking' && !booking.data && booking.isLoading ? <LoadingState /> : null}
      {tab === 'booking' && booking.isError ? <LoadError onRetry={() => void booking.refetch()} /> : null}
      {tab === 'booking' && booking.data ? (
        <BookingSettingsForm settings={booking.data} canEdit={canEdit} onDirtyChange={onBookingDirty} />
      ) : null}

      {tab === 'booking' ? <section className="rounded-md border border-border bg-surface px-4 py-4">
        <SectionHeading
          title="Правила скасування"
          action={
            canEditPolicies ? (
              <Button onClick={() => setEditing('new')}>Додати правило</Button>
            ) : undefined
          }
        />
        <p className="mb-4 max-w-xl text-sm text-muted-foreground">
          Спільні правила для тарифів. Видалення не підтримується — вимикайте неактуальні правила.
        </p>
        {policies.isLoading && !policies.data ? <LoadingState /> : null}
        {policies.isError ? <LoadError onRetry={() => void policies.refetch()} /> : null}
        {!policies.isLoading && !policies.isError && (policies.data?.items.length ?? 0) === 0 ? (
          <EmptyState>Правил скасування ще немає.</EmptyState>
        ) : null}
        <div className="divide-y divide-border border-y border-border">
          {policies.data?.items.map((policy) => (
            <article key={policy.id} className="flex flex-wrap items-start justify-between gap-4 py-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base">{policy.name}</h3>
                  <Badge tone={policy.active ? 'success' : 'neutral'}>
                    {policy.active ? 'Активне' : 'Вимкнене'}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{policy.description ?? '—'}</p>
                <ul className="mt-3 space-y-1 text-sm">
                  <li>За {policy.hoursBefore} год. до заїзду</li>
                  <li>
                    Штраф:{' '}
                    {policy.penaltyAmount || policy.penaltyPercent
                      ? [
                          policy.penaltyAmount ? formatMoneyAmount(policy.penaltyAmount) : null,
                          policy.penaltyPercent ? formatPercentAmount(policy.penaltyPercent) : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')
                      : 'немає'}
                  </li>
                </ul>
              </div>
              {canEditPolicies ? (
                <div className="flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setEditing(policy)}>
                    Редагувати
                  </Button>
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">Лише перегляд</span>
              )}
            </article>
          ))}
        </div>
        <Pagination
          page={policyPage}
          pageSize={POLICY_PAGE_SIZE}
          total={policies.data?.pagination.total ?? 0}
          onPageChange={setPolicyPage}
        />
      </section> : null}

      {tab === 'email' ? <EmailTemplatesPanel embedded onDirtyChange={onEmailDirty} /> : null}

      {tab === 'integrations' ? <section className="rounded-md border border-border bg-surface px-4 py-4">
        {hotel.isLoading && !hotel.data ? <LoadingState /> : null}
        {hotel.isError ? <LoadError onRetry={() => void hotel.refetch()} /> : null}
        <h2 className="font-serif text-[1.4rem] font-medium">Оплата</h2>
        <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
          Онлайн-оплата ще не підключена. У бронюваннях уже є статус і спосіб оплати, тож платіжного провайдера можна
          буде додати без зміни карток бронювання.
        </p>
        <dl className="mt-5 max-w-md text-sm">
          <div className="flex justify-between border-b border-border py-3">
            <dt className="text-muted-foreground">Валюта</dt>
            <dd>{hotel.data?.currency ?? '—'}</dd>
          </div>
          <div className="flex justify-between border-b border-border py-3">
            <dt className="text-muted-foreground">Онлайн-оплата</dt>
            <dd>Не підключено</dd>
          </div>
        </dl>
      </section> : null}

      <Dialog
        open={blocker.state === 'blocked'}
        onOpenChange={(open) => {
          if (!open && blocker.state === 'blocked') blocker.reset()
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Є незбережені зміни</DialogTitle>
            <DialogDescription>Якщо піти зараз, зміни не збережуться.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => blocker.state === 'blocked' && blocker.reset()}>
              Лишитися
            </Button>
            <Button type="button" onClick={() => blocker.state === 'blocked' && blocker.proceed()}>
              Вийти без збереження
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PolicyDialog
        open={editing !== null}
        item={editing && editing !== 'new' ? editing : undefined}
        canWrite={canEditPolicies}
        onOpenChange={(open) => !open && setEditing(null)}
      />
    </div>
  )
}

function HotelForm({
  hotel,
  canEdit,
  onDirtyChange,
}: {
  hotel: HotelSettings
  canEdit: boolean
  onDirtyChange: (dirty: boolean) => void
}) {
  const update = useUpdateHotelSettings()
  const form = useForm<HotelFormValues>({
    resolver: zodResolver(hotelSchema),
    values: {
      name: hotel.name,
      slug: hotel.slug,
      description: hotel.description ?? '',
      email: hotel.email ?? '',
      contactInboxEmail: hotel.contactInboxEmail ?? '',
      phone: hotel.phone ?? '',
      phoneSecondary: hotel.phoneSecondary ?? '',
      address: hotel.address ?? '',
      city: hotel.city ?? '',
      country: hotel.country ?? '',
      currency: hotel.currency,
      timezone: hotel.timezone,
      checkInTime: hotel.checkInTime ?? '',
      checkOutTime: hotel.checkOutTime ?? '',
      receptionHours: hotel.receptionHours ?? '',
      instagramUrl: hotel.instagramUrl ?? '',
      facebookUrl: hotel.facebookUrl ?? '',
      telegramUrl: hotel.telegramUrl ?? '',
      viberUrl: hotel.viberUrl ?? '',
      whatsappUrl: hotel.whatsappUrl ?? '',
    },
  })

  useEffect(() => {
    onDirtyChange(form.formState.isDirty)
    return () => onDirtyChange(false)
  }, [form.formState.isDirty, onDirtyChange])

  return (
    <section className="rounded-md border border-border bg-surface px-4 py-4">
      <SectionHeading title="Готель" />
      <p className="mb-4 text-sm text-muted-foreground">
        Публічні контакти сайту, години проживання та внутрішній ящик форми. Валюта лише UAH.
      </p>
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={form.handleSubmit(async (values) => {
          if (!canEdit) return
          const patch = hotelPatch(hotel, values)
          if (!patch) {
            toast.success('Налаштування збережено')
            return
          }
          try {
            await update.mutateAsync(patch)
            toast.success('Налаштування збережено')
          } catch (error) {
            notifySettingsError(error, (field, message) => {
              if (field in values) form.setError(field as Path<HotelFormValues>, { message })
            })
          }
        })}
      >
        <Field label="Назва" error={form.formState.errors.name?.message}>
          <Input disabled={!canEdit} {...form.register('name')} />
        </Field>
        <Field label="Slug" error={form.formState.errors.slug?.message}>
          <Input disabled={!canEdit} {...form.register('slug')} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Опис" error={form.formState.errors.description?.message}>
            <Textarea disabled={!canEdit} {...form.register('description')} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <h3 className="font-serif text-lg font-medium">Контактна інформація</h3>
          <p className="mt-1 text-sm text-muted-foreground">Ці дані бачать гості на сайті. Порожні необов’язкові поля не показуються.</p>
        </div>
        <Field label="Публічна електронна пошта" error={form.formState.errors.email?.message}>
          <Input type="email" autoComplete="email" placeholder="hello@dakh.ua" disabled={!canEdit} {...form.register('email')} />
        </Field>
        <Field label="Основний телефон" error={form.formState.errors.phone?.message}>
          <Input inputMode="tel" placeholder="+38 (095) 000-00-00" disabled={!canEdit} {...form.register('phone')} />
        </Field>
        <Field label="Додатковий телефон" error={form.formState.errors.phoneSecondary?.message}>
          <Input inputMode="tel" placeholder="+38 (096) 000-00-00" disabled={!canEdit} {...form.register('phoneSecondary')} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Адреса" error={form.formState.errors.address?.message}>
            <Input placeholder="вул. Солонецька, 2-И, с. Мигове" disabled={!canEdit} {...form.register('address')} />
          </Field>
        </div>
        <Field label="Місто" error={form.formState.errors.city?.message}>
          <Input disabled={!canEdit} {...form.register('city')} />
        </Field>
        <Field label="Країна" error={form.formState.errors.country?.message}>
          <Input disabled={!canEdit} {...form.register('country')} />
        </Field>
        <div className="sm:col-span-2">
          <Field
            label="Email для звернень із сайту"
            hint="На цю адресу надходитимуть повідомлення, які гості надсилають через контактну форму сайту DAKH. Це внутрішній ящик, його не показують гостям."
            error={form.formState.errors.contactInboxEmail?.message}
          >
            <Input
              type="email"
              inputMode="email"
              autoComplete="off"
              disabled={!canEdit}
              {...form.register('contactInboxEmail')}
            />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <h3 className="font-serif text-lg font-medium">Години роботи та проживання</h3>
          <p className="mt-1 text-sm text-muted-foreground">Години рецепції окремі від годин ресторану.</p>
        </div>
        <Field label="Години роботи рецепції" error={form.formState.errors.receptionHours?.message}>
          <Input placeholder="08:00–22:00" disabled={!canEdit} {...form.register('receptionHours')} />
        </Field>
        <Field label="Час заїзду" error={form.formState.errors.checkInTime?.message}>
          <Input type="time" disabled={!canEdit} {...form.register('checkInTime')} />
        </Field>
        <Field label="Час виїзду" error={form.formState.errors.checkOutTime?.message}>
          <Input type="time" disabled={!canEdit} {...form.register('checkOutTime')} />
        </Field>
        <div className="sm:col-span-2">
          <h3 className="font-serif text-lg font-medium">Соціальні мережі та месенджери</h3>
          <p className="mt-1 text-sm text-muted-foreground">Порожнє поле прибирає канал із сайту. Дозволені лише безпечні публічні посилання.</p>
        </div>
        <Field label="Instagram" error={form.formState.errors.instagramUrl?.message}>
          <Input placeholder="https://www.instagram.com/…" disabled={!canEdit} {...form.register('instagramUrl')} />
        </Field>
        <Field label="Facebook" error={form.formState.errors.facebookUrl?.message}>
          <Input placeholder="https://www.facebook.com/…" disabled={!canEdit} {...form.register('facebookUrl')} />
        </Field>
        <Field label="Telegram" error={form.formState.errors.telegramUrl?.message}>
          <Input placeholder="https://t.me/…" disabled={!canEdit} {...form.register('telegramUrl')} />
        </Field>
        <Field label="Viber" error={form.formState.errors.viberUrl?.message}>
          <Input placeholder="viber://chat?number=…" disabled={!canEdit} {...form.register('viberUrl')} />
        </Field>
        <Field label="WhatsApp" error={form.formState.errors.whatsappUrl?.message}>
          <Input placeholder="https://wa.me/…" disabled={!canEdit} {...form.register('whatsappUrl')} />
        </Field>
        <Field
          label="Валюта"
          hint="Показується як її повернув сервер. Ця форма не змінює валюту: дозволена лише гривня (UAH)."
        >
          <Input value={hotel.currency} disabled readOnly />
        </Field>
        <Field label="Часовий пояс" error={form.formState.errors.timezone?.message}>
          <Input disabled={!canEdit} {...form.register('timezone')} />
        </Field>
        {canEdit ? (
          <div className="sm:col-span-2 flex items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-xs text-muted-foreground">Зберігає лише цей розділ.</p>
            <Button type="submit" disabled={update.isPending} loading={update.isPending}>
              Зберегти
            </Button>
          </div>
        ) : (
          <p className="sm:col-span-2 text-xs text-muted-foreground">Лише перегляд</p>
        )}
      </form>
    </section>
  )
}

function BookingSettingsForm({
  settings,
  canEdit,
  onDirtyChange,
}: {
  settings: HotelBookingSettings
  canEdit: boolean
  onDirtyChange: (dirty: boolean) => void
}) {
  const update = useUpdateHotelBookingSettings()
  const form = useForm<BookingFormValues>({
    resolver: zodResolver(bookingSchema),
    values: {
      minAdvanceHours: settings.minAdvanceHours,
      maxAdvanceDays: settings.maxAdvanceDays === null ? '' : String(settings.maxAdvanceDays),
      defaultMinStay: settings.defaultMinStay,
      defaultMaxStay: settings.defaultMaxStay === null ? '' : String(settings.defaultMaxStay),
      allowSameDayBooking: settings.allowSameDayBooking,
      allowCancellation: settings.allowCancellation,
      cancellationHours: settings.cancellationHours === null ? '' : String(settings.cancellationHours),
      instagramReservationMinutes:
        settings.instagramReservationMinutes == null ? '' : String(settings.instagramReservationMinutes),
    },
  })
  const reservationMinutes = form.watch('instagramReservationMinutes')
  const reservationReadable = readableReservationMinutes(reservationMinutes)

  useEffect(() => {
    onDirtyChange(form.formState.isDirty)
    return () => onDirtyChange(false)
  }, [form.formState.isDirty, onDirtyChange])

  return (
    <section className="rounded-md border border-border bg-surface px-4 py-4">
      <SectionHeading title="Параметри бронювання" />
      <p className="mb-4 text-sm text-muted-foreground">Правила створення бронювань для цього готелю.</p>
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={form.handleSubmit(async (values) => {
          if (!canEdit) return
          const patch = bookingPatch(settings, values)
          if (!patch) {
            toast.success('Налаштування збережено')
            return
          }
          try {
            await update.mutateAsync(patch)
            toast.success('Налаштування збережено')
          } catch (error) {
            notifySettingsError(error, (field, message) => {
              if (field in values) form.setError(field as Path<BookingFormValues>, { message })
            })
          }
        })}
      >
        <Field
          label="Мінімум годин до заїзду"
          hint="За скільки годин до години заїзду ще можна створити бронювання. 0 — можна в день заїзду, якщо це дозволено нижче."
          error={form.formState.errors.minAdvanceHours?.message}
        >
          <Input type="number" min={0} disabled={!canEdit} {...form.register('minAdvanceHours', { valueAsNumber: true })} />
        </Field>
        <Field label="Максимум днів наперед" hint="Порожнє — без обмеження" error={form.formState.errors.maxAdvanceDays?.message}>
          <Input type="number" min={1} disabled={!canEdit} {...form.register('maxAdvanceDays')} />
        </Field>
        <Field label="Мінімум ночей" error={form.formState.errors.defaultMinStay?.message}>
          <Input type="number" min={1} disabled={!canEdit} {...form.register('defaultMinStay', { valueAsNumber: true })} />
        </Field>
        <Field label="Максимум ночей" hint="Порожнє — без обмеження" error={form.formState.errors.defaultMaxStay?.message}>
          <Input type="number" min={1} disabled={!canEdit} {...form.register('defaultMaxStay')} />
        </Field>
        <CheckboxField form={form} name="allowSameDayBooking" label="Бронювання в день заїзду" disabled={!canEdit} />
        <CheckboxField form={form} name="allowCancellation" label="Скасування дозволено" disabled={!canEdit} />
        <Field label="Годин на скасування" hint="Порожнє — без обмеження" error={form.formState.errors.cancellationHours?.message}>
          <Input type="number" min={0} disabled={!canEdit} {...form.register('cancellationHours')} />
        </Field>
        <div className="sm:col-span-2">
          <Field
            label="Час резервування бронювання з Instagram"
            error={form.formState.errors.instagramReservationMinutes?.message}
          >
            <Input
              type="number"
              min={1}
              max={10080}
              inputMode="numeric"
              disabled={!canEdit}
              {...form.register('instagramReservationMinutes')}
            />
          </Field>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {reservationReadable
              ? `Тривалість: ${reservationReadable}. Зміна тривалості не подовжує вже створені резерви.`
              : reservationMinutes.trim()
                ? 'Вкажіть ціле число хвилин від 1 до 10080.'
                : 'Порожнє поле вимикає створення нових резервів з Instagram. Зміна тривалості не подовжує вже створені резерви.'}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            На цей час помешкання недоступне для інших бронювань. Якщо адміністратор не підтвердить бронювання, резерв буде знято автоматично.
          </p>
        </div>
        {canEdit ? (
          <div className="sm:col-span-2 flex items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-xs text-muted-foreground">Зберігає лише цей розділ.</p>
            <Button type="submit" disabled={update.isPending} loading={update.isPending}>
              Зберегти
            </Button>
          </div>
        ) : (
          <p className="sm:col-span-2 text-xs text-muted-foreground">Лише перегляд</p>
        )}
      </form>
    </section>
  )
}

function CheckboxField<T extends FieldValues>({
  form,
  name,
  label,
  disabled,
}: {
  form: UseFormReturn<T>
  name: Path<T>
  label: string
  disabled: boolean
}) {
  return (
    <Controller
      control={form.control}
      name={name}
      render={({ field }) => (
        <label className="flex items-center gap-3 pt-7 text-sm">
          <Checkbox checked={field.value === true} disabled={disabled} onCheckedChange={(value) => field.onChange(value === true)} />
          {label}
        </label>
      )}
    />
  )
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="space-y-3 border-t border-border py-10">
      <p className="text-sm">Не вдалося завантажити дані</p>
      <Button size="sm" variant="outline" onClick={onRetry}>
        Спробувати ще раз
      </Button>
    </div>
  )
}

function hotelPatch(current: HotelSettings, values: HotelFormValues): HotelSettingsUpdate | null {
  const patch: HotelSettingsUpdate = {}
  const name = values.name.trim()
  const slug = values.slug.trim().toLowerCase()
  const timezone = values.timezone.trim()
  if (name !== current.name) patch.name = name
  if (slug !== current.slug) patch.slug = slug
  assignText(patch, 'description', current.description, values.description)
  assignText(patch, 'email', current.email, values.email.trim().toLowerCase())
  const contactInboxEmail = values.contactInboxEmail.trim().toLowerCase()
  if (contactInboxEmail !== (current.contactInboxEmail ?? '').trim().toLowerCase()) {
    patch.contactInboxEmail = contactInboxEmail
  }
  assignText(patch, 'phone', current.phone, values.phone)
  assignText(patch, 'phoneSecondary', current.phoneSecondary ?? null, values.phoneSecondary)
  assignText(patch, 'address', current.address, values.address)
  assignText(patch, 'city', current.city, values.city)
  assignText(patch, 'country', current.country, values.country)
  if (timezone !== current.timezone) patch.timezone = timezone
  assignTime(patch, 'checkInTime', current.checkInTime, values.checkInTime)
  assignTime(patch, 'checkOutTime', current.checkOutTime, values.checkOutTime)
  assignText(patch, 'receptionHours', current.receptionHours ?? null, values.receptionHours)
  assignText(patch, 'instagramUrl', current.instagramUrl ?? null, values.instagramUrl)
  assignText(patch, 'facebookUrl', current.facebookUrl ?? null, values.facebookUrl)
  assignText(patch, 'telegramUrl', current.telegramUrl ?? null, values.telegramUrl)
  assignText(patch, 'viberUrl', current.viberUrl ?? null, values.viberUrl)
  assignText(patch, 'whatsappUrl', current.whatsappUrl ?? null, values.whatsappUrl)
  return Object.keys(patch).length > 0 ? patch : null
}

function bookingPatch(current: HotelBookingSettings, values: BookingFormValues): HotelBookingSettingsUpdate | null {
  const patch: HotelBookingSettingsUpdate = {}
  const maxAdvanceDays = blankToNull(values.maxAdvanceDays)
  const defaultMaxStay = blankToNull(values.defaultMaxStay)
  const cancellationHours = blankToNull(values.cancellationHours)
  if (values.minAdvanceHours !== current.minAdvanceHours) patch.minAdvanceHours = values.minAdvanceHours
  if (maxAdvanceDays !== current.maxAdvanceDays) patch.maxAdvanceDays = maxAdvanceDays
  if (values.defaultMinStay !== current.defaultMinStay) patch.defaultMinStay = values.defaultMinStay
  if (defaultMaxStay !== current.defaultMaxStay) patch.defaultMaxStay = defaultMaxStay
  if (values.allowSameDayBooking !== current.allowSameDayBooking) patch.allowSameDayBooking = values.allowSameDayBooking
  if (values.allowCancellation !== current.allowCancellation) patch.allowCancellation = values.allowCancellation
  if (cancellationHours !== current.cancellationHours) patch.cancellationHours = cancellationHours
  const instagramReservationMinutes = blankToNull(values.instagramReservationMinutes)
  const durationKnown = Object.prototype.hasOwnProperty.call(current, 'instagramReservationMinutes')
  if (durationKnown && instagramReservationMinutes !== current.instagramReservationMinutes) {
    patch.instagramReservationMinutes = instagramReservationMinutes
  } else if (!durationKnown && instagramReservationMinutes !== null) {
    patch.instagramReservationMinutes = instagramReservationMinutes
  }
  return Object.keys(patch).length > 0 ? patch : null
}

function assignText(
  patch: HotelSettingsUpdate,
  field:
    | 'description'
    | 'email'
    | 'phone'
    | 'phoneSecondary'
    | 'address'
    | 'city'
    | 'country'
    | 'receptionHours'
    | 'instagramUrl'
    | 'facebookUrl'
    | 'telegramUrl'
    | 'viberUrl'
    | 'whatsappUrl',
  current: string | null,
  value: string,
) {
  const next = value.trim() ? value.trim() : null
  if (next !== current) patch[field] = next
}

function assignTime(patch: HotelSettingsUpdate, field: 'checkInTime' | 'checkOutTime', current: string | null, value: string) {
  const next = clockOrNull(value)
  if (next !== current) patch[field] = next
}

function clockOrNull(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return null
  const match = /^([01]\d|2[0-3]):([0-5]\d)/.exec(trimmed)
  return match ? `${match[1]}:${match[2]}` : trimmed
}

function blankToNull(value: string) {
  const trimmed = value.trim()
  return trimmed ? Number(trimmed) : null
}

function notifySettingsError(error: unknown, setField: (field: string, message: string) => void) {
  if (!(error instanceof ApiError)) {
    toast.error(errorMessage(error))
    return
  }
  if (error.status === 403) {
    toast.error('Недостатньо прав для зміни налаштувань')
    return
  }
  if (error.status === 404) {
    toast.error(error.message || 'Готель не знайдено')
    return
  }
  if (error.status === 409) {
    const message = error.code === 'SLUG_ALREADY_EXISTS' ? 'Готель з таким slug вже існує' : error.message
    setField('slug', message)
    toast.error(message)
    return
  }
  if (error.details?.length) {
    for (const detail of error.details) {
      const separator = detail.indexOf(':')
      if (separator > 0) setField(detail.slice(0, separator).trim(), detail.slice(separator + 1).trim() || detail)
    }
    toast.error(error.details.join('. '))
    return
  }
  toast.error(error.message)
}

const policySchema = z
  .object({
    name: z.string().trim().min(1, 'Вкажіть назву').max(200, 'Назва задовга'),
    description: z.string().max(4000, 'Опис задовгий'),
    hoursBefore: z.number({ invalid_type_error: 'Вкажіть години' }).int().min(0, 'Має бути не менше 0'),
    penaltyAmount: z.string(),
    penaltyPercent: z.string(),
    active: z.enum(['yes', 'no']),
  })
  .superRefine((values, ctx) => {
    const amount = values.penaltyAmount.trim()
    if (amount && !MONEY_RE.test(amount)) {
      ctx.addIssue({
        code: 'custom',
        path: ['penaltyAmount'],
        message: 'Невідʼємне число з не більше ніж двома знаками після коми',
      })
    }
    const percent = values.penaltyPercent.trim()
    if (percent) {
      if (!PERCENT_RE.test(percent)) {
        ctx.addIssue({
          code: 'custom',
          path: ['penaltyPercent'],
          message: 'Відсоток від 0 до 100 з не більше ніж двома знаками після коми',
        })
      } else if (percentExceedsHundred(percent)) {
        ctx.addIssue({
          code: 'custom',
          path: ['penaltyPercent'],
          message: 'Відсоток має бути від 0 до 100',
        })
      }
    }
  })

function PolicyDialog({
  open,
  item,
  canWrite,
  onOpenChange,
}: {
  open: boolean
  item?: CancellationPolicy
  canWrite: boolean
  onOpenChange: (open: boolean) => void
}) {
  const create = useCreateAdminCancellationPolicy()
  const update = useUpdateAdminCancellationPolicy()
  const pending = create.isPending || update.isPending
  const form = useForm<z.infer<typeof policySchema>>({
    resolver: zodResolver(policySchema),
    values: {
      name: item?.name ?? '',
      description: item?.description ?? '',
      hoursBefore: item?.hoursBefore ?? 24,
      penaltyAmount: item?.penaltyAmount ?? '',
      penaltyPercent: item?.penaltyPercent ?? '',
      active: item?.active === false ? 'no' : 'yes',
    },
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{item ? 'Редагувати правило' : 'Нове правило'}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={form.handleSubmit(async (values) => {
            if (!canWrite) {
              toast.error('Недостатньо прав для цієї дії')
              return
            }
            try {
              const amountTrimmed = values.penaltyAmount.trim()
              const percentTrimmed = values.penaltyPercent.trim()
              const penaltyAmount = amountTrimmed ? normalizeMoneyString(amountTrimmed) : null
              const penaltyPercent = percentTrimmed ? normalizePercentString(percentTrimmed) : null
              if (amountTrimmed && penaltyAmount === null) {
                form.setError('penaltyAmount', {
                  message: 'Невідʼємне число з не більше ніж двома знаками після коми',
                })
                return
              }
              if (percentTrimmed && penaltyPercent === null) {
                form.setError('penaltyPercent', { message: 'Відсоток має бути від 0 до 100' })
                return
              }
              const input = {
                name: values.name,
                description: values.description.trim() ? values.description.trim() : null,
                hoursBefore: values.hoursBefore,
                penaltyAmount,
                penaltyPercent,
                active: values.active === 'yes',
              }
              if (item) {
                await update.mutateAsync({ id: item.id, input })
              } else {
                await create.mutateAsync(input)
              }
              toast.success('Збережено')
              onOpenChange(false)
            } catch (error) {
              if (error instanceof ApiError && error.status === 403) {
                toast.error('Недостатньо прав для цієї дії')
                return
              }
              if (error instanceof ApiError && error.details?.length) {
                toast.error(error.details.join('. '))
                return
              }
              toast.error(errorMessage(error))
            }
          })}
        >
          <Field label="Назва" error={form.formState.errors.name?.message}>
            <Input disabled={!canWrite} {...form.register('name')} />
          </Field>
          <Field label="Опис" error={form.formState.errors.description?.message}>
            <Textarea disabled={!canWrite} {...form.register('description')} />
          </Field>
          <Field label="Годин до заїзду" error={form.formState.errors.hoursBefore?.message}>
            <Input
              type="number"
              disabled={!canWrite}
              {...form.register('hoursBefore', { valueAsNumber: true })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Штраф, ₴" error={form.formState.errors.penaltyAmount?.message}>
              <Input
                inputMode="decimal"
                placeholder="0.00"
                disabled={!canWrite}
                {...form.register('penaltyAmount')}
              />
            </Field>
            <Field label="Штраф, %" error={form.formState.errors.penaltyPercent?.message}>
              <Input
                inputMode="decimal"
                placeholder="0.00"
                disabled={!canWrite}
                {...form.register('penaltyPercent')}
              />
            </Field>
          </div>
          <Field label="Стан">
            <Select
              value={form.watch('active')}
              onValueChange={(value: 'yes' | 'no') => form.setValue('active', value)}
              disabled={!canWrite}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="yes">Активне</SelectItem>
                <SelectItem value="no">Вимкнене</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Скасувати
            </Button>
            <Button type="submit" disabled={!canWrite || pending} loading={pending}>
              Зберегти
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
