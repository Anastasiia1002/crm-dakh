import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useBlocker } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { EmptyState, LoadingState, SectionHeading } from '@/components/ui/states'
import { useAuth } from '@/hooks/useAuth'
import { useReviewSettings, useUpdateReviewSettings } from '@/hooks/useReviewSettings'
import { ApiError } from '@/lib/api-error'
import { errorMessage } from '@/lib/errors'
import { hasPermission } from '@/lib/permissions'
import type { ReviewSettingsPatch } from '@/lib/review-settings'
import {
  DISABLE_AUTOMATION_COPY,
  ENABLE_AUTOMATION_COPY,
  REVIEW_SETTINGS_BOUNDS,
  buildReviewSettingsPatch,
  formValuesFromOwner,
  formatActivation,
  reviewSaveIntent,
  reviewSettingsFormSchema,
  reviewStatusMessages,
  type LegacyReviewSettings,
  type OwnerReviewSettings,
  type ParsedReviewSettings,
  type ReviewSettingsFormValues,
} from '@/lib/review-settings'
import { usePreserveEdits } from '@/lib/unsaved-work'

export function ReviewSettingsPage({
  fixture,
  access,
  save,
}: {
  fixture?: ParsedReviewSettings
  access?: { view: boolean; edit: boolean }
  save?: (patch: ReviewSettingsPatch) => Promise<ParsedReviewSettings>
} = {}) {
  const { user } = useAuth()
  const canView = access ? access.view : hasPermission(user, 'reviews.read')
  const canEdit = access ? access.edit : hasPermission(user, 'settings.update')
  const query = useReviewSettings(Boolean(canView && !fixture))
  const data = fixture ?? query.data

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Налаштування"
        description="Автоматичні запити відгуків після виїзду. Тут видно, чи вони готові до роботи."
      />
      {!fixture && !canView ? (
        <EmptyState>Недостатньо прав, щоб переглянути налаштування відгуків.</EmptyState>
      ) : null}
      {!fixture && canView && query.isLoading ? <LoadingState /> : null}
      {!fixture && canView && query.isError ? <SettingsLoadError error={query.error} onRetry={() => void query.refetch()} /> : null}
      {data?.contract === 'owner' ? <OwnerSettings settings={data} canEdit={canEdit} save={save} /> : null}
      {data?.contract === 'legacy' ? <LegacySettings settings={data} /> : null}
      {data?.contract === 'unsupported' ? (
        <EmptyState>Сервер повернув невідомий формат налаштувань. Збереження вимкнено.</EmptyState>
      ) : null}
    </div>
  )
}

function OwnerSettings({
  settings,
  canEdit,
  save,
}: {
  settings: OwnerReviewSettings
  canEdit: boolean
  save?: (patch: ReviewSettingsPatch) => Promise<ParsedReviewSettings>
}) {
  const form = useForm<ReviewSettingsFormValues>({
    resolver: zodResolver(reviewSettingsFormSchema),
    defaultValues: formValuesFromOwner(settings),
  })
  const serialized = JSON.stringify(formValuesFromOwner(settings))
  const dirty = form.formState.isDirty
  usePreserveEdits(canEdit && dirty)
  const blocker = useBlocker(canEdit && dirty)

  useEffect(() => {
    if (!dirty) return
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [dirty])
  const [confirm, setConfirm] = useState<'enable' | 'disable' | null>(null)
  const [pendingValues, setPendingValues] = useState<ReviewSettingsFormValues | null>(null)
  const update = useUpdateReviewSettings((next) => {
    form.reset(formValuesFromOwner(next))
    setConfirm(null)
    setPendingValues(null)
  }, save)

  useEffect(() => {
    if (form.formState.isDirty) return
    form.reset(JSON.parse(serialized) as ReviewSettingsFormValues)
  }, [form, serialized])

  const status = reviewStatusMessages(settings)
  const activated = formatActivation(settings.preference.hotelAutomationActivatedAt)
  const editable = canEdit

  function requestSave(values: ReviewSettingsFormValues) {
    const intent = reviewSaveIntent(settings.preference.hotelInvitesEnabled, values.hotelInvitesEnabled)
    if (intent === 'save') {
      update.mutate(buildReviewSettingsPatch(values))
      return
    }
    setPendingValues(values)
    setConfirm(intent)
  }

  function confirmSave() {
    if (!pendingValues || update.isPending) return
    update.mutate(buildReviewSettingsPatch(pendingValues))
  }

  return (
    <>
      <section className="rounded-md border border-border bg-surface px-4 py-4" aria-label="Стан автоматизації">
        <SectionHeading title="Стан автоматизації" />
        <div className="mb-4 flex flex-wrap gap-2">
          <Badge tone={settings.preference.hotelInvitesEnabled ? 'confirmed' : 'neutral'}>
            {settings.preference.hotelInvitesEnabled ? 'Автоматичні запити: увімкнено' : 'Автоматичні запити: вимкнено'}
          </Badge>
          <Badge tone={settings.effective.hotelScheduling && settings.effective.hotelDelivery ? 'success' : 'warning'}>
            {settings.effective.hotelScheduling && settings.effective.hotelDelivery ? 'Готовність: готові' : 'Готовність: недоступні'}
          </Badge>
        </div>
        <ul className="space-y-2 text-sm leading-relaxed">
          {status.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <form
        className="space-y-6"
        onSubmit={form.handleSubmit(requestSave)}
        noValidate
      >
        <section className="rounded-md border border-border bg-surface px-4 py-4">
          <SectionHeading title="Готель" />
          <div className="space-y-4">
            <Controller
              control={form.control}
              name="hotelInvitesEnabled"
              render={({ field }) => (
                <label className="flex items-start gap-3 text-sm">
                  <Checkbox
                    checked={field.value}
                    disabled={!editable || update.isPending}
                    onCheckedChange={(value) => field.onChange(value === true)}
                  />
                  <span>
                    <span className="block font-medium">Автоматичні запити відгуків після виїзду</span>
                    <span className="mt-1 block text-muted-foreground">
                      Запит створюється після фактичного виїзду. Типова затримка — 3 години. Історичні виїзди не добираються.
                    </span>
                  </span>
                </label>
              )}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Затримка після виїзду"
                htmlFor="hotel-delay-hours"
                error={form.formState.errors.hotelDelayHours?.message}
                hint={`Ціле число годин від ${REVIEW_SETTINGS_BOUNDS.hotelDelayHours.min} до ${REVIEW_SETTINGS_BOUNDS.hotelDelayHours.max}. Відлік починається від фактичного виїзду. Нова затримка діє для майбутніх запрошень і не переносить уже заплановані.`}
              >
                <Input
                  id="hotel-delay-hours"
                  inputMode="numeric"
                  autoComplete="off"
                  disabled={!editable || update.isPending}
                  {...form.register('hotelDelayHours')}
                />
              </Field>
              <Field
                label="Термін дії посилання"
                htmlFor="invitation-ttl-days"
                error={form.formState.errors.invitationTtlDays?.message}
                hint={`Ціле число днів від ${REVIEW_SETTINGS_BOUNDS.invitationTtlDays.min} до ${REVIEW_SETTINGS_BOUNDS.invitationTtlDays.max}.`}
              >
                <Input
                  id="invitation-ttl-days"
                  inputMode="numeric"
                  autoComplete="off"
                  disabled={!editable || update.isPending}
                  {...form.register('invitationTtlDays')}
                />
              </Field>
            </div>
            <p className="text-sm text-muted-foreground">
              {activated
                ? `Автоматизацію збережено ${activated}.`
                : settings.preference.hotelInvitesEnabled
                  ? 'Дату активації ще не збережено: автоматичні запити ще не можуть стартувати.'
                  : 'Дату активації ще не збережено.'}
            </p>
            {editable ? (
              <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground" role="status">
                  {dirty ? 'Є незбережені зміни' : 'Немає незбережених змін'}
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!dirty || update.isPending}
                    onClick={() => form.reset(formValuesFromOwner(settings))}
                  >
                    Скасувати
                  </Button>
                  <Button type="submit" disabled={!dirty || update.isPending} loading={update.isPending && !confirm}>
                    Зберегти
                  </Button>
                </div>
              </div>
            ) : (
              <p className="border-t border-border pt-4 text-sm text-muted-foreground">
                Лише перегляд. Змінювати автоматизацію може користувач із правом оновлення налаштувань.
              </p>
            )}
          </div>
        </section>
      </form>

      <section className="rounded-md border border-border bg-surface px-4 py-4">
        <SectionHeading title="Ресторан" />
        <p className="text-sm text-muted-foreground">Автоматичні запрошення ресторану ще недоступні.</p>
      </section>

      <section className="rounded-md border border-border bg-surface px-4 py-4">
        <SectionHeading title="Канал доставки" />
        <ul className="space-y-2 text-sm">
          <li>
            Доступний канал: email.{' '}
            {settings.provider.email === 'configured'
              ? 'Канал налаштовано. Фактичну доставку в скриньку ще не підтверджено.'
              : 'Канал ще не налаштовано.'}
          </li>
        </ul>
        <p className="mt-3 text-sm text-muted-foreground">Запрошення надсилаються українською.</p>
      </section>

      <ConfirmDialog
        open={confirm === 'enable'}
        title="Увімкнути автоматичні запрошення?"
        description={ENABLE_AUTOMATION_COPY}
        confirmLabel="Увімкнути"
        pending={update.isPending}
        onOpenChange={(open) => {
          if (!open && !update.isPending) setConfirm(null)
        }}
        onConfirm={confirmSave}
      />
      <ConfirmDialog
        open={confirm === 'disable'}
        title="Вимкнути автоматичні запрошення?"
        description={DISABLE_AUTOMATION_COPY}
        confirmLabel="Вимкнути"
        destructive
        pending={update.isPending}
        onOpenChange={(open) => {
          if (!open && !update.isPending) setConfirm(null)
        }}
        onConfirm={confirmSave}
      />
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Є незбережені зміни"
        description="Якщо піти зараз, зміни налаштувань відгуків не збережуться."
        confirmLabel="Вийти без збереження"
        onOpenChange={(open) => {
          if (!open && blocker.state === 'blocked') blocker.reset()
        }}
        onConfirm={() => {
          if (blocker.state === 'blocked') blocker.proceed()
        }}
      />
    </>
  )
}

function LegacySettings({ settings }: { settings: LegacyReviewSettings }) {
  const activated = formatActivation(settings.automationActivatedAt)
  return (
    <section className="rounded-md border border-border bg-surface px-4 py-4">
      <SectionHeading title="Готель" />
      <p className="mb-4 text-sm text-muted-foreground">
        Цей сервер ще не приймає збереження налаштувань відгуків. Значення нижче лише для перегляду.
      </p>
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Автоматичні запрошення</dt>
          <dd>{settings.hotelInvitesEnabled ? 'Увімкнено в налаштуваннях' : 'Вимкнено в налаштуваннях'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Затримка після виїзду</dt>
          <dd>{settings.hotelDelayHours} год.</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Термін дії посилання</dt>
          <dd>{settings.invitationTtlDays} дн.</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Надсилання листів</dt>
          <dd>{settings.deliveryEnabled === false ? 'Надсилання листів ще не активовано' : settings.deliveryEnabled ? 'Надсилання листів дозволено' : 'Стан невідомий'}</dd>
        </div>
      </dl>
      <p className="mt-4 text-sm text-muted-foreground">
        {activated ? `Записана дата активації: ${activated}.` : 'Дату активації не повернуто.'}
      </p>
      <p className="mt-4 text-sm text-muted-foreground">Автоматичні запрошення ресторану ще недоступні. Доступний канал: email.</p>
    </section>
  )
}

function SettingsLoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const missing = error instanceof ApiError && error.status === 404
  const forbidden = error instanceof ApiError && error.status === 403
  const message = missing
    ? 'Налаштування відгуків ще недоступні на цьому сервері.'
    : forbidden
      ? 'Недостатньо прав, щоб переглянути налаштування відгуків.'
      : errorMessage(error)
  return (
    <div className="space-y-3">
      <EmptyState>{message}</EmptyState>
      {missing || forbidden ? null : (
        <Button type="button" variant="outline" onClick={onRetry}>
          Спробувати ще раз
        </Button>
      )}
    </div>
  )
}
