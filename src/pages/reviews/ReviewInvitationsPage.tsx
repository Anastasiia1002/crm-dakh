import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { PageSkeleton, QueryErrorState } from '@/components/ui/page-status'
import { EmptyState } from '@/components/ui/states'
import { useAuth } from '@/hooks/useAuth'
import { useCancelInvitation, useCreateInvitation, useResendInvitation, useReviewInvitations } from '@/hooks/useReviews'
import { getInvitationTemplate } from '@/api/reviews'
import { errorMessage } from '@/lib/errors'
import { hasPermission } from '@/lib/permissions'
import {
  INVITATION_REASON_LABELS,
  INVITATION_STATUS_LABELS,
  REVIEW_TYPE_LABELS,
  SCHEDULING_ORIGIN_LABELS,
  manualInvitationBody,
  type InvitationItem,
  type InvitationStatus,
} from '@/lib/reviews'
import { ReviewDenied } from '@/pages/reviews/ReviewsLayout'

export function ReviewInvitationsPage({ items }: { items?: InvitationItem[] } = {}) {
  const { user } = useAuth()
  const canRead = hasPermission(user, 'reviews.invitations.read')
  const canManage = hasPermission(user, 'reviews.invitations.manage') || Boolean(items)
  const allowSubmit = !items
  const [status, setStatus] = useState<InvitationStatus | ''>('')
  const query = useReviewInvitations(status || undefined, canRead && !items)
  const rows = items ?? query.data?.items

  if (!items && !canRead) return <ReviewDenied>Недостатньо прав, щоб переглянути запрошення.</ReviewDenied>

  return (
    <div className="space-y-6">
      <PageHeader
        title="Запрошення"
        description="Список без сторінок і без окремої картки. Гостя, токен, адресу і час доставки він не повертає. Канал доставки запрошення тут окремо не приходить."
      />
      <label className="block max-w-xs space-y-1 text-xs text-muted-foreground">
        <span>Статус</span>
        <select
          className="h-11 w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground"
          value={status}
          onChange={(event) => setStatus(event.target.value as InvitationStatus | '')}
        >
          <option value="">Усі</option>
          {Object.entries(INVITATION_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {!items && query.isLoading ? <PageSkeleton label="Завантаження запрошень…" /> : null}
      {!items && query.isError ? <QueryErrorState error={query.error} onRetry={() => void query.refetch()} /> : null}
      {rows && rows.length === 0 ? <EmptyState>Запрошень немає.</EmptyState> : null}
      <div className="space-y-3">
        {rows?.map((item) => (
          <InvitationRow key={item.id} item={item} canManage={canManage} allowSubmit={allowSubmit} />
        ))}
      </div>
      {canManage ? <CreateInvitation allowSubmit={allowSubmit} /> : null}
      <TemplatePreview frozen={!allowSubmit} />
    </div>
  )
}

function InvitationRow({ item, canManage, allowSubmit }: { item: InvitationItem; canManage: boolean; allowSubmit: boolean }) {
  const resend = useResendInvitation()
  const cancel = useCancelInvitation()
  const [confirm, setConfirm] = useState<'resend' | 'cancel' | null>(null)
  const ambiguous = item.status === 'AMBIGUOUS'
  const closed = item.status === 'COMPLETED' || item.status === 'CANCELLED' || item.status === 'REVOKED'
  const origin = item.schedulingOrigin ? SCHEDULING_ORIGIN_LABELS[item.schedulingOrigin] : 'Походження невідоме'

  return (
    <article className="rounded-md border border-border bg-surface px-4 py-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={ambiguous ? 'warning' : item.status === 'SENT' || item.status === 'COMPLETED' ? 'success' : 'neutral'}>
          {INVITATION_STATUS_LABELS[item.status]}
        </Badge>
        <span>{REVIEW_TYPE_LABELS[item.reviewType]}</span>
        <span className="text-muted-foreground">{origin}</span>
      </div>
      <dl className="mt-3 grid gap-2 sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Заплановано</dt>
          <dd>{item.scheduledForKyiv}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Адреса одержувача</dt>
          <dd>{item.recipientPresent ? 'Є' : 'Немає'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Спроби</dt>
          <dd>{item.attemptCount}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Операція</dt>
          <dd>
            {item.bookingId ? (
              <Link className="underline-offset-4 hover:underline" to={`/admin/bookings/${item.bookingId}`}>
                Бронювання
              </Link>
            ) : item.restaurantOrderId ? (
              'Замовлення ресторану'
            ) : (
              '—'
            )}
          </dd>
        </div>
      </dl>
      {item.failureReason ? <p className="mt-2">Причина помилки: {item.failureReason}</p> : null}
      {item.skipReason ? <p className="mt-2">Причина пропуску: {INVITATION_REASON_LABELS[item.skipReason] ?? item.skipReason}</p> : null}
      {ambiguous ? (
        <p className="mt-2 text-muted-foreground">
          Автоматично це запрошення не повторюється. Якщо провайдер уже прийняв лист, його не можна відкликати.
        </p>
      ) : null}
      {canManage ? (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Button type="button" variant="outline" disabled={ambiguous || closed || resend.isPending} onClick={() => setConfirm('resend')}>
            Надіслати знову
          </Button>
          <Button type="button" variant="outline" disabled={closed || cancel.isPending} onClick={() => setConfirm('cancel')}>
            Скасувати
          </Button>
        </div>
      ) : null}
      <ConfirmDialog
        open={confirm === 'resend'}
        title="Запланувати ще одне надсилання?"
        description="Буде створено новий термін відправки. Це не повтор непідтвердженої доставки і не відкликає лист, який провайдер уже прийняв."
        confirmLabel="Запланувати"
        pending={resend.isPending}
        onOpenChange={(open) => {
          if (!open && !resend.isPending) setConfirm(null)
        }}
        onConfirm={() => {
          if (!allowSubmit) {
            setConfirm(null)
            return
          }
          resend.mutate(item.id, { onSuccess: () => setConfirm(null) })
        }}
      />
      <ConfirmDialog
        open={confirm === 'cancel'}
        title="Скасувати запрошення?"
        description="Скасування змінює статус запрошення. Лист, який провайдер уже прийняв, відкликати не можна."
        confirmLabel="Скасувати запрошення"
        destructive
        pending={cancel.isPending}
        onOpenChange={(open) => {
          if (!open && !cancel.isPending) setConfirm(null)
        }}
        onConfirm={() => {
          if (!allowSubmit) {
            setConfirm(null)
            return
          }
          cancel.mutate(item.id, { onSuccess: () => setConfirm(null) })
        }}
      />
    </article>
  )
}

function CreateInvitation({ allowSubmit }: { allowSubmit: boolean }) {
  const create = useCreateInvitation()
  const [bookingId, setBookingId] = useState('')
  const [restaurantOrderId, setRestaurantOrderId] = useState('')
  const [open, setOpen] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const prepared = manualInvitationBody({ bookingId, restaurantOrderId })

  return (
    <section className="max-w-xl space-y-3 rounded-md border border-border bg-surface px-4 py-4">
      <h2 className="font-serif text-xl">Нове запрошення</h2>
      <p className="text-sm text-muted-foreground">Потрібне одне: ідентифікатор бронювання або замовлення ресторану. Тип відгуку надсилати не потрібно.</p>
      <Field label="Бронювання" htmlFor="invite-booking">
        <Input id="invite-booking" value={bookingId} onChange={(event) => setBookingId(event.target.value)} autoComplete="off" />
      </Field>
      <Field label="Замовлення ресторану" htmlFor="invite-order">
        <Input id="invite-order" value={restaurantOrderId} onChange={(event) => setRestaurantOrderId(event.target.value)} autoComplete="off" />
      </Field>
      {'error' in prepared && (bookingId || restaurantOrderId) ? <p className="text-xs text-destructive">{prepared.error}</p> : null}
      {result ? <p className="text-sm">{result}</p> : null}
      <Button type="button" disabled={'error' in prepared || create.isPending} onClick={() => setOpen(true)}>
        Створити
      </Button>
      <ConfirmDialog
        open={open}
        title="Створити запрошення?"
        description="Запит піде на сервер. Лист не відправляється цим кроком, якщо доставку вимкнено."
        confirmLabel="Створити"
        pending={create.isPending}
        onOpenChange={(next) => {
          if (!next && !create.isPending) setOpen(false)
        }}
        onConfirm={() => {
          if ('error' in prepared) return
          if (!allowSubmit) {
            setOpen(false)
            return
          }
          create.mutate(prepared.body, {
            onSuccess: (created) => {
              setOpen(false)
              const reason = created.reason ? ` (${INVITATION_REASON_LABELS[created.reason] ?? created.reason})` : ''
              const status = created.status in INVITATION_STATUS_LABELS ? INVITATION_STATUS_LABELS[created.status as InvitationStatus] : created.status
              setResult(`Сервер відповів: ${status}${reason}.`)
              setBookingId('')
              setRestaurantOrderId('')
            },
          })
        }}
      />
    </section>
  )
}

function TemplatePreview({ frozen }: { frozen: boolean }) {
  const [template, setTemplate] = useState<{ subject: string; text: string } | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function load(kind: 'HOTEL' | 'RESTAURANT') {
    setError(null)
    try {
      setTemplate(await getInvitationTemplate(kind))
    } catch (caught) {
      setError(errorMessage(caught))
    }
  }

  return (
    <section className="space-y-3">
      <h2 className="font-serif text-xl">Шаблон</h2>
      <p className="text-sm text-muted-foreground">Запит повертає тему і текст. Посилання в тексті лишається плейсхолдером, без токена.</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" variant="outline" disabled={frozen} onClick={() => void load('HOTEL')}>
          Готель
        </Button>
        <Button type="button" variant="outline" disabled={frozen} onClick={() => void load('RESTAURANT')}>
          Ресторан
        </Button>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {template ? (
        <div className="space-y-2 text-sm">
          <p className="font-medium">{template.subject}</p>
          <p className="whitespace-pre-wrap text-muted-foreground">{template.text}</p>
        </div>
      ) : null}
    </section>
  )
}
