import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { PageHeader } from '@/components/ui/page-header'
import { useAuth } from '@/hooks/useAuth'
import { useCommitImport, usePreviewImport } from '@/hooks/useReviews'
import { hasPermission } from '@/lib/permissions'
import {
  HISTORICAL_IMPORT_MAX_BYTES,
  HISTORICAL_IMPORT_MAX_ROWS,
  IMPORT_ISSUE_LABELS,
  groupHistoricalIssues,
  type HistoricalCommit,
  type HistoricalPreview,
} from '@/lib/reviews'
import { ReviewDenied } from '@/pages/reviews/ReviewsLayout'

const COLUMNS =
  'reviewType, createdAt, authorName, text, overall, scaleMin, scaleMax, ratings, originalPublicationStatus, reply, externalReviewId, externalTransactionRef'

export function ReviewImportPage({
  preview,
  committed: committedFixture,
  confirmOpen = false,
}: {
  preview?: HistoricalPreview
  committed?: HistoricalCommit
  confirmOpen?: boolean
} = {}) {
  const { user } = useAuth()
  const canImport = hasPermission(user, 'reviews.moderate') || Boolean(preview)
  const previewMutation = usePreviewImport()
  const commit = useCommitImport()
  const [file, setFile] = useState<{ name: string; kind: 'csv' | 'xlsx'; payload: string } | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)
  const [result, setResult] = useState<HistoricalPreview | null>(preview ?? null)
  const [committed, setCommitted] = useState<HistoricalCommit | null>(committedFixture ?? null)
  const [open, setOpen] = useState(confirmOpen)
  const shown = result ?? preview ?? null
  const groups = shown ? groupHistoricalIssues(shown) : null

  if (!preview && !hasPermission(user, 'reviews.moderate')) {
    return <ReviewDenied>Недостатньо прав, щоб імпортувати відгуки.</ReviewDenied>
  }

  async function onFile(selected: File | undefined) {
    setLocalError(null)
    setResult(null)
    setCommitted(null)
    if (!selected) {
      setFile(null)
      return
    }
    if (selected.size > HISTORICAL_IMPORT_MAX_BYTES) {
      setFile(null)
      setLocalError('Файл більший за 1 МБ.')
      return
    }
    const kind = selected.name.toLowerCase().endsWith('.xlsx') ? 'xlsx' : 'csv'
    const payload = kind === 'csv' ? await selected.text() : arrayBufferToBase64(await selected.arrayBuffer())
    setFile({ name: selected.name, kind, payload })
  }

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Імпорт"
        description={`CSV або XLSX, до ${HISTORICAL_IMPORT_MAX_ROWS} рядків і 1 МБ. Імпорт не публікує відгуки, не об’єднує гостей і не надсилає листів.`}
      />
      <p className="text-sm text-muted-foreground">Колонки: {COLUMNS}. Формули у файлі сервер відхиляє.</p>
      <p className="text-sm text-muted-foreground">
        Сервер не повертає окремий список незіставлених гостей або операцій. Готовий рядок ще не означає, що гостя знайдено.
      </p>
      <p className="text-sm text-muted-foreground">
        Структуровані рядки можна перевірити і зберегти окремими запитами. Цей екран надсилає файл, щоб межі розміру і кількості рядків перевірив сервер.
      </p>
      {canImport ? (
        <input
          type="file"
          accept=".csv,text/csv,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={(event) => void onFile(event.target.files?.[0])}
        />
      ) : null}
      {localError ? <p className="text-sm text-destructive">{localError}</p> : null}
      {file ? (
        <Button type="button" disabled={previewMutation.isPending} loading={previewMutation.isPending} onClick={() => previewMutation.mutate(file, { onSuccess: setResult })}>
          Перевірити
        </Button>
      ) : null}
      {groups ? (
        <section className="space-y-3 text-sm">
          <p>Прийнято рядків: {groups.accepted}</p>
          <IssueList title="Повтори" issues={groups.duplicate} />
          <IssueList title="Некоректні рядки" issues={groups.invalid} />
          {file && !preview ? (
            <Button type="button" onClick={() => setOpen(true)}>
              Імпортувати
            </Button>
          ) : null}
        </section>
      ) : null}
      {committed ? (
        <p className="text-sm">
          Створено {committed.created}. Опубліковано {committed.published}. Запрошень надіслано {committed.invitationsSent}.
        </p>
      ) : null}
      <ConfirmDialog
        open={open}
        title="Імпортувати перевірені рядки?"
        description="Відгуки залишаться неопублікованими, доки їх не промодерують. Запрошення і листи не створюються. Гості не об’єднуються."
        confirmLabel="Імпортувати"
        pending={commit.isPending}
        onOpenChange={(next) => {
          if (!next && !commit.isPending) setOpen(false)
        }}
        onConfirm={() => {
          if (!file) {
            setOpen(false)
            return
          }
          commit.mutate(file, {
            onSuccess: (value) => {
              setCommitted(value)
              setOpen(false)
            },
          })
        }}
      />
    </div>
  )
}

function IssueList({ title, issues }: { title: string; issues: { index: number; code: string }[] }) {
  return (
    <div>
      <h2 className="font-medium">{title}</h2>
      {issues.length === 0 ? <p className="text-muted-foreground">Немає.</p> : null}
      <ul className="space-y-1">
        {issues.map((issue) => (
          <li key={`${issue.index}-${issue.code}`}>
            {issue.index < 0 ? 'Файл' : `Рядок ${issue.index}`}: {IMPORT_ISSUE_LABELS[issue.code] ?? issue.code}
          </li>
        ))}
      </ul>
    </div>
  )
}

function arrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}
