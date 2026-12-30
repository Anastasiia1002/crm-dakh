import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState, LoadingState } from '@/components/ui/states'
import { useAuth } from '@/hooks/useAuth'
import { useApplyChoiceChanges, useChoiceRuns, useChoiceStatus, usePreviewChoiceChanges } from '@/hooks/useReviews'
import { ApiError } from '@/lib/api-error'
import { previewCanApply, type ChoiceIncrementalPreview } from '@/lib/choice-preview'
import { errorMessage } from '@/lib/errors'
import { formatDateTimeKyiv } from '@/lib/format'
import { hasPermission } from '@/lib/permissions'
import type { ChoiceRun, ChoiceStatus } from '@/lib/reviews'

const STATUS_LABELS: Record<ChoiceStatus['status'], string> = {
  NOT_CONFIGURED: 'Не підключено',
  PENDING_AUTHORIZATION: 'Потрібна авторизація',
  CONNECTED: 'Підключено',
  ERROR: 'Помилка з’єднання',
}

export function ChoiceIntegrationPanel({
  status,
  runs,
  preview,
}: {
  status?: ChoiceStatus
  runs?: ChoiceRun[]
  preview?: ChoiceIncrementalPreview | null
} = {}) {
  const { user } = useAuth()
  const canRead = hasPermission(user, 'integrations.read')
  const canSync = hasPermission(user, 'integrations.sync')
  const statusQuery = useChoiceStatus(canRead && !status)
  const runsQuery = useChoiceRuns(canRead && !runs)
  const previewMutation = usePreviewChoiceChanges()
  const applyMutation = useApplyChoiceChanges()
  const [localPreview, setLocalPreview] = useState<ChoiceIncrementalPreview | null>(preview ?? null)
  const [previewUnavailable, setPreviewUnavailable] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const current = status ?? statusQuery.data
  const history = runs ?? runsQuery.data?.items ?? []
  const shownPreview = preview ?? localPreview

  if (!canRead) {
    return <p className="text-sm text-muted-foreground">Недостатньо прав, щоб переглянути інтеграцію ChoiceQR.</p>
  }

  async function checkChanges(continuation?: ChoiceIncrementalPreview['continuation']) {
    setPreviewUnavailable(false)
    try {
      const result = await previewMutation.mutateAsync(continuation ?? null)
      setLocalPreview(result)
    } catch (error) {
      if (error instanceof ApiError && (error.status === 400 || error.status === 404)) {
        setPreviewUnavailable(true)
        setLocalPreview(null)
        return
      }
      throw error
    }
  }

  return (
    <section className="space-y-5 rounded-md border border-border bg-surface px-4 py-4">
      <div>
        <h2 className="font-serif text-[1.4rem] font-medium">ChoiceQR</h2>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
          Клієнти та відгуки ресторану. Готельні бронювання сюди не входять.
        </p>
      </div>

      {!status && statusQuery.isLoading ? <LoadingState label="Завантаження стану ChoiceQR…" /> : null}
      {!status && statusQuery.isError ? (
        <p className="text-sm text-destructive">{errorMessage(statusQuery.error)}</p>
      ) : null}

      {current ? (
        <div className="space-y-4">
          <Badge tone={current.status === 'CONNECTED' ? 'success' : current.status === 'ERROR' ? 'cancelled' : 'pending'}>
            {STATUS_LABELS[current.status]}
          </Badge>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Fact label="Остання успішна синхронізація" value={current.lastSyncAt ? formatDateTimeKyiv(current.lastSyncAt) : 'Ще не було'} />
            <Fact label="Автоматична синхронізація" value={current.syncEnabled ? 'Увімкнена' : 'Вимкнена'} />
            <Fact label="Пов’язані клієнти" value={current.summary ? String(current.summary.linkedCustomers) : '—'} />
            <Fact label="Завантажені відгуки ресторану" value={current.summary ? String(current.summary.importedReviews) : '—'} />
            <Fact label="Конфлікти, які потребують перевірки" value={current.summary ? String(current.summary.identityConflicts) : '—'} />
          </dl>
          {current.status === 'PENDING_AUTHORIZATION' ? (
            <p className="text-sm text-muted-foreground">Потрібно завершити авторизацію ChoiceQR. Зверніться до власника.</p>
          ) : null}
          {current.status === 'ERROR' ? (
            <p className="text-sm text-muted-foreground">З’єднання з ChoiceQR зараз недоступне. Спробуйте пізніше або зверніться до власника.</p>
          ) : null}
          <div className="flex flex-wrap gap-3 text-sm">
            <Link className="text-primary underline-offset-4 hover:underline" to="/admin/guests">
              Відкрити клієнтів
            </Link>
            <Link className="text-primary underline-offset-4 hover:underline" to="/admin/reviews/all">
              Відкрити відгуки
            </Link>
          </div>
        </div>
      ) : null}

      {canSync ? (
        <div className="space-y-3">
          <Button type="button" onClick={() => void checkChanges()} disabled={previewMutation.isPending}>
            {previewMutation.isPending ? 'Перевіряємо зміни…' : 'Перевірити зміни'}
          </Button>
          {previewUnavailable ? (
            <p className="text-sm text-muted-foreground">
              Перевірка змін стане доступною після оновлення сервера. Поточний стан і історія вже доступні.
            </p>
          ) : null}
          {previewMutation.isError && !previewUnavailable ? (
            <p className="text-sm text-destructive">Не вдалося перевірити зміни. Спробуйте ще раз.</p>
          ) : null}
          {shownPreview ? <PreviewResult preview={shownPreview} onContinue={() => void checkChanges(shownPreview.continuation)} continuing={previewMutation.isPending} /> : null}
          {previewCanApply(shownPreview) ? (
            <Button type="button" onClick={() => setConfirmOpen(true)} disabled={applyMutation.isPending}>
              Застосувати зміни
            </Button>
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Перевірку і застосування змін може виконати лише власник.</p>
      )}

      <div className="space-y-3">
        <h3 className="font-serif text-xl">Історія синхронізації</h3>
        {!runs && runsQuery.isLoading ? <LoadingState label="Завантаження історії…" /> : null}
        {!runs && runsQuery.isError ? <p className="text-sm text-destructive">{errorMessage(runsQuery.error)}</p> : null}
        {history.length === 0 && !runsQuery.isLoading ? <EmptyState>Синхронізацій ще не було.</EmptyState> : null}
        <ul className="space-y-3">
          {history.map((run) => (
            <li key={run.id} className="rounded-md border border-border px-3 py-3 text-sm">
              <p className="font-medium">{runLabel(run)}</p>
              <p className="mt-1 text-muted-foreground">
                {formatDateTimeKyiv(run.startedAt)}
                {run.completedAt ? ` — ${formatDateTimeKyiv(run.completedAt)}` : ''}
              </p>
              <p className="mt-1">
                Отримано {run.fetchedCount}, додано {run.createdCount}, оновлено {run.updatedCount}, без змін {run.skippedCount}.
              </p>
            </li>
          ))}
        </ul>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Застосувати зміни ChoiceQR?"
        description="Буде виконано синхронізацію клієнтів і відгуків за останньою повною перевіркою. Автоматична синхронізація залишиться вимкненою."
        confirmLabel="Застосувати зміни"
        pending={applyMutation.isPending}
        onOpenChange={setConfirmOpen}
        onConfirm={() => {
          if (!shownPreview?.planDigest) return
          void applyMutation.mutateAsync({ planDigest: shownPreview.planDigest, expiresAt: shownPreview.expiresAt }).then(() => {
            setConfirmOpen(false)
            setLocalPreview(null)
          })
        }}
      />
    </section>
  )
}

function PreviewResult({
  preview,
  onContinue,
  continuing,
}: {
  preview: ChoiceIncrementalPreview
  onContinue: () => void
  continuing: boolean
}) {
  return (
    <div className="space-y-3 rounded-md border border-border px-3 py-3 text-sm">
      <p className="font-medium">{preview.complete ? 'Перевірка завершена' : 'Перевірка ще не завершена'}</p>
      <dl className="grid gap-2 sm:grid-cols-2">
        <Fact label="Нові клієнти" value={String(preview.customers.newGuests)} />
        <Fact label="Оновлення клієнтів" value={String(preview.customers.guestUpdates)} />
        <Fact label="Нові відгуки" value={String(preview.feedback.newReviews)} />
        <Fact label="Уже завантажені відгуки" value={String(preview.feedback.alreadyImported)} />
        <Fact label="Конфлікти, які потребують перевірки" value={String(preview.customers.identityConflicts)} />
      </dl>
      {preview.partial ? (
        <div className="space-y-2">
          <p className="text-muted-foreground">Це неповний результат. Застосувати зміни можна лише після повної перевірки.</p>
          <Button type="button" variant="outline" onClick={onContinue} disabled={continuing}>
            Продовжити перевірку
          </Button>
        </div>
      ) : null}
    </div>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

function runLabel(run: ChoiceRun) {
  const resource = run.resource === 'CUSTOMERS' ? 'клієнтів' : run.resource === 'FEEDBACK' ? 'відгуків' : 'даних'
  if (run.status === 'FAILED') return `Не вдалося синхронізувати ${resource}`
  if (run.status === 'SKIPPED') return `Синхронізацію ${resource} пропущено`
  if (run.dryRun) return `Перевірка ${resource}`
  return `Синхронізація ${resource}`
}
