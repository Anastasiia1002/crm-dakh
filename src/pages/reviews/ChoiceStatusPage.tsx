import { Badge } from '@/components/ui/badge'
import { PageHeader } from '@/components/ui/page-header'
import { PageSkeleton, QueryErrorState } from '@/components/ui/page-status'
import { EmptyState } from '@/components/ui/states'
import { useAuth } from '@/hooks/useAuth'
import { useChoiceRuns, useChoiceStatus } from '@/hooks/useReviews'
import { formatDateTimeKyiv } from '@/lib/format'
import { hasPermission } from '@/lib/permissions'
import type { ChoiceRun, ChoiceStatus } from '@/lib/reviews'
import { ReviewDenied } from '@/pages/reviews/ReviewsLayout'

const STATUS_LABELS = {
  NOT_CONFIGURED: 'Не налаштовано',
  PENDING_AUTHORIZATION: 'Очікує авторизації',
  CONNECTED: 'Підключено',
  ERROR: 'Помилка',
} as const

const RESOURCE_LABELS = {
  CUSTOMERS: 'Клієнти',
  ORDERS: 'Замовлення',
  FEEDBACK: 'Відгуки',
  RESERVATIONS: 'Резерви',
} as const

const RUN_STATUS_LABELS = {
  RUNNING: 'Триває',
  SUCCEEDED: 'Завершено',
  FAILED: 'Помилка',
  INTERRUPTED: 'Перервано',
  SKIPPED: 'Пропущено',
} as const

export function ChoiceStatusPage({ status, runs }: { status?: ChoiceStatus; runs?: ChoiceRun[] } = {}) {
  const { user } = useAuth()
  const canRead = hasPermission(user, 'integrations.read')
  const statusQuery = useChoiceStatus(canRead && !status)
  const runsQuery = useChoiceRuns(canRead && !runs)
  const current = status ?? statusQuery.data
  const history = runs ?? runsQuery.data?.items

  if (!status && !canRead) return <ReviewDenied>Недостатньо прав, щоб переглянути Choice.</ReviewDenied>

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Choice"
        description="Лише стан підключення і історія запусків. Підключення і синхронізацію звідси не запускаємо."
      />
      {!status && statusQuery.isLoading ? <PageSkeleton label="Завантаження Choice…" /> : null}
      {!status && statusQuery.isError ? <QueryErrorState error={statusQuery.error} onRetry={() => void statusQuery.refetch()} /> : null}
      {current ? <StatusCard status={current} /> : null}
      <section className="space-y-3">
        <h2 className="font-serif text-xl">Запуски</h2>
        <p className="text-sm text-muted-foreground">
          Статус не містить окремого переліку типів ресурсів. Історія може містити клієнтів, замовлення, відгуки і резерви.
        </p>
        {!runs && runsQuery.isLoading ? <PageSkeleton label="Завантаження запусків…" /> : null}
        {!runs && runsQuery.isError ? <QueryErrorState error={runsQuery.error} onRetry={() => void runsQuery.refetch()} /> : null}
        {history && history.length === 0 ? <EmptyState>Запусків ще немає.</EmptyState> : null}
        <ul className="space-y-3">
          {history?.map((run) => (
            <li key={run.id} className="rounded-md border border-border bg-surface px-4 py-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{RESOURCE_LABELS[run.resource]}</span>
                <Badge tone={run.status === 'FAILED' ? 'cancelled' : run.status === 'SUCCEEDED' ? 'success' : 'neutral'}>{RUN_STATUS_LABELS[run.status]}</Badge>
                {run.dryRun ? <Badge tone="pending">Перевірка</Badge> : null}
              </div>
              <p className="mt-2 text-muted-foreground">
                {formatDateTimeKyiv(run.startedAt)}
                {run.completedAt ? ` — ${formatDateTimeKyiv(run.completedAt)}` : ''}
              </p>
              <p className="mt-1">
                Отримано {run.fetchedCount}, створено {run.createdCount}, оновлено {run.updatedCount}, пропущено {run.skippedCount}, конфліктів {run.conflictCount}, помилок {run.failedCount}.
              </p>
              {run.errorSummary ? <p className="mt-1">{run.errorSummary}</p> : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function StatusCard({ status }: { status: ChoiceStatus }) {
  return (
    <section className="space-y-3 rounded-md border border-border bg-surface px-4 py-4 text-sm">
      <Badge tone={status.status === 'CONNECTED' ? 'success' : status.status === 'ERROR' ? 'cancelled' : 'neutral'}>
        {STATUS_LABELS[status.status]}
      </Badge>
      <dl className="grid gap-3 sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">З’єднання увімкнено</dt>
          <dd>{status.enabled ? 'Так' : 'Ні'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Синхронізація доступна</dt>
          <dd>{status.syncEnabled ? 'Так' : 'Ні'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Останній запуск</dt>
          <dd>{status.lastSyncAt ? formatDateTimeKyiv(status.lastSyncAt) : '—'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Джерело облікових даних</dt>
          <dd>{status.credentialSource === 'none' ? 'Немає' : status.credentialSource === 'environment' ? 'Середовище' : 'База'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Заклад</dt>
          <dd>{status.establishmentId ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Домен</dt>
          <dd>{status.domain ?? '—'}</dd>
        </div>
      </dl>
      {status.lastErrorCode ? <p>Остання помилка: {status.lastErrorCode}</p> : null}
      <p className="text-muted-foreground">Вебхуки: {status.webhookIngestion === 'not_implemented' ? 'не реалізовано' : status.webhookIngestion}.</p>
      <p className="text-muted-foreground">
        Список незіставлених осіб цей статус не повертає, тому прив’язку гостя звідси не пропонуємо.
      </p>
    </section>
  )
}
