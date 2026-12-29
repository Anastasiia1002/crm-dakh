import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useBlocker } from 'react-router-dom'
import { toast } from 'sonner'
import {
  getEmailBranding,
  getEmailTemplate,
  listEmailTemplates,
  previewEmailTemplate,
  restoreEmailTemplate,
  sendTestEmail,
  updateEmailBranding,
  updateEmailTemplate,
  type EmailBranding,
  type EmailLocale,
  type EmailPreview,
  type EmailTemplateContent,
  type EmailTemplateDetail,
  type EmailTemplateSummary,
} from '@/api/email-templates'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select'
import { LoadingState } from '@/components/ui/states'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/hooks/useAuth'
import { EMAIL_TEMPLATE_GROUPS, isSupportedEmailTemplateKey } from '@/lib/email-template-registry'
import { ApiError } from '@/lib/api-error'
import { errorMessage } from '@/lib/errors'
import { hasPermission } from '@/lib/permissions'
import { CATALOG_STALE_TIME } from '@/lib/queryClient'

type Draft = EmailTemplateContent
type FocusedField = 'subject' | 'heading' | 'body' | 'signature'
type PendingChange = { key?: string; locale?: EmailLocale; openBranding?: boolean; closeBranding?: boolean }

function testEmailFailureMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 503 && error.code === 'EMAIL_UNAVAILABLE') {
    const outcome = error.emailFailure?.outcome
    if (outcome === 'unknown') {
      return 'Результат надсилання тестового листа невідомий. Перевірте пошту перед повторною спробою.'
    }
    if (outcome === 'disabled') {
      return 'Надсилання листів вимкнено. Тестовий лист не надіслано.'
    }
    return 'Не вдалося надіслати тестовий лист. Поштовий сервіс не підтвердив приймання.'
  }
  return errorMessage(error)
}

function previewPreheader(html: string | undefined) {
  if (!html) return ''
  const match = /data-preheader="([^"]*)"/.exec(html)
  return match?.[1] ?? ''
}

function missingRequiredVariables(detail: EmailTemplateDetail, draft: Draft) {
  const haystack = `${draft.subject}\n${draft.heading}\n${draft.body}\n${draft.ctaLabel ?? ''}\n${draft.signature}`
  return detail.variables.filter((variable) => variable.required && !haystack.includes(`{{${variable.key}}}`))
}

const emptyDraft: Draft = { subject: '', heading: '', body: '', ctaLabel: null, signature: '' }

function stamp(updatedAt: string | null, updatedByName: string | null) {
  if (!updatedAt) return ''
  const when = new Date(updatedAt).toLocaleString('uk-UA', { dateStyle: 'medium', timeStyle: 'short' })
  return updatedByName ? `Оновлено ${when}, ${updatedByName}` : `Оновлено ${when}`
}

function sameContent(left: Draft, right: Draft) {
  return (
    left.subject === right.subject &&
    left.heading === right.heading &&
    left.body === right.body &&
    (left.ctaLabel ?? '') === (right.ctaLabel ?? '') &&
    left.signature === right.signature
  )
}

function templateStatus(dirty: boolean, customized: boolean) {
  if (dirty) return 'Незбережені зміни'
  if (customized) return 'Змінений шаблон'
  return 'Стандартний шаблон'
}

function groupedTemplates(templates: EmailTemplateSummary[]) {
  const byKey = new Map(templates.map((item) => [item.key, item]))
  return EMAIL_TEMPLATE_GROUPS.map((group) => ({
    ...group,
    templates: group.keys.map((key) => byKey.get(key)).filter((item): item is EmailTemplateSummary => Boolean(item)),
  })).filter((group) => group.templates.length > 0)
}

export function EmailTemplatesPage() {
  return <Navigate to="/admin/settings?tab=email" replace />
}

export function EmailTemplatesPanel({
  embedded = false,
  onDirtyChange,
}: {
  embedded?: boolean
  onDirtyChange?: (dirty: boolean) => void
}) {
  const { user } = useAuth()
  const canRead = hasPermission(user, 'settings.read')
  const canEdit = hasPermission(user, 'settings.update')
  const list = useQuery({
    queryKey: ['email-templates'],
    queryFn: ({ signal }) => listEmailTemplates(signal),
    enabled: canRead,
    staleTime: CATALOG_STALE_TIME,
  })
  const templates = (list.data?.templates ?? []).filter((item) => isSupportedEmailTemplateKey(item.key))
  const groups = groupedTemplates(templates)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [locale, setLocale] = useState<EmailLocale>('uk')
  const [templateDirty, setTemplateDirty] = useState(false)
  const [brandingDirty, setBrandingDirty] = useState(false)
  const [brandingOpen, setBrandingOpen] = useState(false)
  const [editorEpoch, setEditorEpoch] = useState(0)
  const [pending, setPending] = useState<PendingChange | null>(null)
  const dirty = templateDirty || brandingDirty
  const blocker = useBlocker(!embedded && dirty)
  const ordered = groups.flatMap((group) => group.templates)
  const activeKey = selectedKey && ordered.some((item) => item.key === selectedKey) ? selectedKey : (ordered[0]?.key ?? null)

  useEffect(() => {
    onDirtyChange?.(dirty)
    return () => onDirtyChange?.(false)
  }, [dirty, onDirtyChange])

  useEffect(() => {
    if (!dirty) return
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [dirty])

  function applyChange(next: PendingChange) {
    setTemplateDirty(false)
    setBrandingDirty(false)
    if (next.key) setSelectedKey(next.key)
    if (next.locale) setLocale(next.locale)
    if (next.openBranding) setBrandingOpen(true)
    if (next.closeBranding) setBrandingOpen(false)
    if (next.key || next.locale || next.openBranding) setEditorEpoch((value) => value + 1)
    setPending(null)
  }

  function requestChange(next: PendingChange) {
    if (dirty) setPending(next)
    else applyChange(next)
  }

  function requestOpenBranding() {
    if (brandingOpen) return
    if (templateDirty) setPending({ openBranding: true })
    else setBrandingOpen(true)
  }

  function requestCloseBranding() {
    if (brandingDirty) setPending({ closeBranding: true })
    else setBrandingOpen(false)
  }

  if (!canRead) {
    return (
      <div className="max-w-3xl">
        <PageHeader title="Шаблони листів" description="Недостатньо прав, щоб переглядати шаблони." />
      </div>
    )
  }

  return (
    <div className="@container w-full min-w-0 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        {embedded ? (
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Налаштуйте повідомлення, які отримують гості та співробітники DAKH.
          </p>
        ) : (
          <PageHeader
            title="Шаблони листів"
            description="Налаштуйте повідомлення, які отримують гості та співробітники DAKH."
            actions={
              <Button variant="outline" asChild>
                <Link to="/admin/settings">До налаштувань</Link>
              </Button>
            }
          />
        )}
        <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={requestOpenBranding}>
          Оформлення листів
        </Button>
      </div>
      {list.isLoading ? <LoadingState /> : null}
      {list.isError ? <p className="text-sm text-destructive">{errorMessage(list.error)}</p> : null}
      {activeKey ? (
        <TemplateEditor
          key={`${activeKey}:${locale}:${editorEpoch}`}
          templateKey={activeKey}
          groups={groups}
          locale={locale}
          canEdit={canEdit}
          actorEmail={user?.email ?? ''}
          onDirtyChange={setTemplateDirty}
          onSelectKey={(key) => {
            if (key !== activeKey) requestChange({ key })
          }}
          onSelectLocale={(next) => {
            if (next !== locale) requestChange({ locale: next })
          }}
        />
      ) : list.data ? (
        <p className="text-sm text-muted-foreground">Шаблонів листів зараз немає.</p>
      ) : null}
      <Dialog
        open={brandingOpen}
        onOpenChange={(open) => {
          if (open) requestOpenBranding()
          else requestCloseBranding()
        }}
      >
        <DialogContent className="max-h-[min(90dvh,calc(100dvh-2rem))] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>Оформлення листів</DialogTitle>
            <DialogDescription>Кольори, логотип і підпис, які система додає до листів DAKH.</DialogDescription>
          </DialogHeader>
          {brandingOpen ? <BrandingPanel canEdit={canEdit} onDirtyChange={setBrandingDirty} /> : null}
        </DialogContent>
      </Dialog>
      <Dialog
        open={blocker.state === 'blocked' || pending !== null}
        onOpenChange={(open) => {
          if (open) return
          if (blocker.state === 'blocked') blocker.reset()
          setPending(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Є незбережені зміни</DialogTitle>
            <DialogDescription>Якщо піти зараз, зміни не збережуться.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (blocker.state === 'blocked') blocker.reset()
                setPending(null)
              }}
            >
              Лишитися
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (pending) applyChange(pending)
                if (blocker.state === 'blocked') blocker.proceed()
              }}
            >
              Вийти без збереження
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function TemplateEditor({
  templateKey,
  groups,
  locale,
  canEdit,
  actorEmail,
  onDirtyChange,
  onSelectKey,
  onSelectLocale,
}: {
  templateKey: string
  groups: { id: string; labelUk: string; templates: EmailTemplateSummary[] }[]
  locale: EmailLocale
  canEdit: boolean
  actorEmail: string
  onDirtyChange: (dirty: boolean) => void
  onSelectKey: (key: string) => void
  onSelectLocale: (locale: EmailLocale) => void
}) {
  const queryClient = useQueryClient()
  const detail = useQuery({
    queryKey: ['email-template', templateKey, locale],
    queryFn: ({ signal }) => getEmailTemplate(templateKey, locale, signal),
    staleTime: CATALOG_STALE_TIME,
  })
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [baseline, setBaseline] = useState<Draft>(emptyDraft)
  const [loaded, setLoaded] = useState('')
  const [busy, setBusy] = useState<'save' | 'restore' | 'test' | null>(null)
  const [restoreOpen, setRestoreOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewSource, setPreviewSource] = useState<Draft>(emptyDraft)
  const [saveError, setSaveError] = useState<string | null>(null)
  const focus = useRef<FocusedField>('body')

  useEffect(() => {
    if (!detail.data) return
    const mark = `${detail.data.key}:${detail.data.locale}:${detail.data.updatedAt ?? 'default'}:${detail.data.customized}`
    if (mark === loaded) return
    const next = contentOf(detail.data)
    setDraft(next)
    setBaseline(next)
    setPreviewSource(next)
    setLoaded(mark)
    setSaveError(null)
  }, [detail.data, loaded])

  const dirty = !sameContent(draft, baseline)

  useEffect(() => {
    onDirtyChange(dirty)
    return () => onDirtyChange(false)
  }, [dirty, onDirtyChange])

  useEffect(() => {
    const timer = window.setTimeout(() => setPreviewSource(draft), 350)
    return () => window.clearTimeout(timer)
  }, [draft])

  const preview = useQuery({
    queryKey: ['email-template-preview', templateKey, locale, previewSource],
    queryFn: ({ signal }) => previewEmailTemplate(templateKey, locale, previewSource, signal),
    enabled: Boolean(detail.data) && previewSource.subject.length > 0,
    placeholderData: (previous) => previous,
  })

  const summary = groups.flatMap((group) => group.templates).find((item) => item.key === templateKey)
  const missing = detail.data ? missingRequiredVariables(detail.data, draft) : []

  function insertVariable(key: string) {
    const token = `{{${key}}}`
    const name = focus.current
    const element = document.getElementById(fieldId(name))
    const control = element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement ? element : null
    setDraft((current) => {
      const value = current[name]
      const start = control?.selectionStart ?? value.length
      const end = control?.selectionEnd ?? value.length
      return { ...current, [name]: `${value.slice(0, start)}${token}${value.slice(end)}` }
    })
    window.setTimeout(() => control?.focus(), 0)
  }

  async function save() {
    if (busy) return
    setBusy('save')
    setSaveError(null)
    try {
      const saved = await updateEmailTemplate(templateKey, locale, {
        ...draft,
        ctaLabel: detail.data?.ctaApplicable ? draft.ctaLabel : null,
      })
      const next = contentOf(saved)
      setDraft(next)
      setBaseline(next)
      setLoaded(`${saved.key}:${saved.locale}:${saved.updatedAt ?? 'default'}:${saved.customized}`)
      await queryClient.invalidateQueries({ queryKey: ['email-templates'] })
      await queryClient.invalidateQueries({ queryKey: ['email-template', templateKey, locale] })
      toast.success('Шаблон збережено')
    } catch (error) {
      const message = errorMessage(error)
      setSaveError(message)
      toast.error(message)
    } finally {
      setBusy(null)
    }
  }

  async function restore() {
    if (busy) return
    setBusy('restore')
    try {
      const saved = await restoreEmailTemplate(templateKey, locale)
      const next = contentOf(saved)
      setDraft(next)
      setBaseline(next)
      setLoaded(`${saved.key}:${saved.locale}:${saved.updatedAt ?? 'default'}:${saved.customized}`)
      setRestoreOpen(false)
      setSaveError(null)
      await queryClient.invalidateQueries({ queryKey: ['email-templates'] })
      await queryClient.invalidateQueries({ queryKey: ['email-template', templateKey, locale] })
      toast.success('Повернуто стандартний текст')
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(null)
    }
  }

  async function sendTest() {
    if (busy) return
    setBusy('test')
    try {
      await sendTestEmail(templateKey, locale)
      toast.success('Поштовий сервіс прийняв тестовий лист. Це ще не підтвердження отримання.')
    } catch (error) {
      toast.error(testEmailFailureMessage(error))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="grid min-w-0 gap-6 @min-[56rem]:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] @min-[56rem]:items-start">
      <div className="min-w-0 space-y-4">
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <Field label="Лист" htmlFor="email-template">
            <Select value={templateKey} onValueChange={onSelectKey}>
              <SelectTrigger id="email-template" aria-label="Лист" className="min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-[min(24rem,70dvh)]">
                {groups.map((group) => (
                  <SelectGroup key={group.id}>
                    <SelectLabel>{group.labelUk}</SelectLabel>
                    {group.templates.map((item) => (
                      <SelectItem key={item.key} value={item.key} className="min-h-11">
                        {item.titleUk}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Мова" htmlFor="email-locale">
            <Select value={locale} onValueChange={(value) => onSelectLocale(value as EmailLocale)}>
              <SelectTrigger id="email-locale" aria-label="Мова" className="min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="uk" className="min-h-11">
                  Українська
                </SelectItem>
                <SelectItem value="en" className="min-h-11">
                  English
                </SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
        <section className="min-w-0 space-y-4 rounded-md border border-border bg-surface p-4">
          {summary ? <p className="text-sm text-muted-foreground">{summary.descriptionUk}</p> : null}
          <details className="rounded-md border border-border bg-background px-3 py-2">
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">Що формує система</summary>
            <p className="pb-2 text-sm leading-relaxed text-muted-foreground">
              Можна змінювати тему, заголовок, текст, підпис кнопки і підпис листа. Логотип, картки з даними, коди, адреси
              кнопок і службові попередження формує система. Змінні на кшталт назви готелю підставляються автоматично.
            </p>
          </details>
          {detail.isLoading ? <LoadingState /> : null}
          {detail.isError ? <p className="text-sm text-destructive">{errorMessage(detail.error)}</p> : null}
          {detail.data ? (
            <>
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {templateStatus(dirty, detail.data.customized)}
                {!dirty && detail.data.customized && stamp(detail.data.updatedAt, detail.data.updatedByName)
                  ? ` · ${stamp(detail.data.updatedAt, detail.data.updatedByName)}`
                  : ''}
              </p>
              {missing.length > 0 ? (
                <p className="text-sm text-destructive">
                  Бракує обов’язкових змінних: {missing.map((variable) => variable.labelUk).join(', ')}.
                </p>
              ) : null}
              {saveError ? <p className="text-sm text-destructive">{saveError}</p> : null}
              <Field label="Тема" htmlFor="email-subject">
                <Input
                  id="email-subject"
                  value={draft.subject}
                  readOnly={!canEdit}
                  onFocus={() => {
                    focus.current = 'subject'
                  }}
                  onChange={(event) => setDraft((current) => ({ ...current, subject: event.target.value }))}
                />
              </Field>
              <Field label="Заголовок" htmlFor="email-heading">
                <Input
                  id="email-heading"
                  value={draft.heading}
                  readOnly={!canEdit}
                  onFocus={() => {
                    focus.current = 'heading'
                  }}
                  onChange={(event) => setDraft((current) => ({ ...current, heading: event.target.value }))}
                />
              </Field>
              <Field label="Текст" htmlFor="email-body" hint="Кожен рядок лишається окремим абзацом.">
                <Textarea
                  id="email-body"
                  className="min-h-56"
                  value={draft.body}
                  readOnly={!canEdit}
                  onFocus={() => {
                    focus.current = 'body'
                  }}
                  onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))}
                />
              </Field>
              {detail.data.ctaApplicable ? (
                <Field label="Підпис кнопки" htmlFor="email-cta" hint="Адресу кнопки задає система. Її не можна змінити в тексті.">
                  <Input
                    id="email-cta"
                    value={draft.ctaLabel ?? ''}
                    readOnly={!canEdit}
                    onChange={(event) => setDraft((current) => ({ ...current, ctaLabel: event.target.value }))}
                  />
                </Field>
              ) : null}
              <Field label="Підпис" htmlFor="email-signature">
                <Textarea
                  id="email-signature"
                  className="min-h-20"
                  value={draft.signature}
                  readOnly={!canEdit}
                  onFocus={() => {
                    focus.current = 'signature'
                  }}
                  onChange={(event) => setDraft((current) => ({ ...current, signature: event.target.value }))}
                />
              </Field>
              <div>
                <p className="mb-2 text-sm font-medium">Підставити дані</p>
                <p className="mb-2 text-xs text-muted-foreground">Натисніть назву, щоб вставити її в активне поле.</p>
                <div className="flex flex-wrap gap-2">
                  {detail.data.variables.map((variable) => (
                    <Button
                      key={variable.key}
                      type="button"
                      variant="outline"
                      disabled={!canEdit}
                      onClick={() => insertVariable(variable.key)}
                    >
                      {variable.labelUk}
                      {variable.required ? ' *' : ''}
                    </Button>
                  ))}
                </div>
              </div>
              {canEdit ? (
                <div className="flex flex-wrap gap-2">
                  <Button type="button" disabled={!dirty || busy !== null} loading={busy === 'save'} onClick={() => void save()}>
                    {busy === 'save' ? 'Збереження…' : 'Зберегти зміни'}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={dirty || busy !== null}
                    loading={busy === 'test'}
                    onClick={() => void sendTest()}
                  >
                    {busy === 'test' ? 'Надсилання…' : 'Надіслати тестовий лист'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() => {
                      if (detail.data.customized || dirty) setRestoreOpen(true)
                      else void restore()
                    }}
                  >
                    Відновити стандартний текст
                  </Button>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Перегляд доступний. Змінювати шаблони можуть адміністратори.</p>
              )}
              {canEdit && dirty ? (
                <p className="text-xs text-muted-foreground">Є незбережені зміни. Тестовий лист піде лише після збереження.</p>
              ) : null}
              {canEdit && actorEmail ? (
                <p className="text-xs text-muted-foreground">Тест надійде на {actorEmail}. Коди та посилання в ньому вигадані.</p>
              ) : null}
            </>
          ) : null}
        </section>
      </div>
      <EmailPreviewPane
        preview={preview.data}
        loading={preview.isLoading || preview.isFetching}
        error={preview.isError ? errorMessage(preview.error) : null}
        expanded={previewOpen}
        onExpandedChange={setPreviewOpen}
      />
      <Dialog open={restoreOpen} onOpenChange={setRestoreOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Відновити стандартний текст?</DialogTitle>
            <DialogDescription>Збережена версія цієї мови буде видалена. Інша мова лишиться без змін.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRestoreOpen(false)}>
              Скасувати
            </Button>
            <Button type="button" disabled={busy !== null} loading={busy === 'restore'} onClick={() => void restore()}>
              Відновити
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function EmailPreviewPane({
  preview,
  loading,
  error,
  expanded,
  onExpandedChange,
}: {
  preview: EmailPreview | undefined
  loading: boolean
  error: string | null
  expanded: boolean
  onExpandedChange: (open: boolean) => void
}) {
  const preheader = previewPreheader(preview?.html)
  return (
    <aside className="min-w-0 space-y-3 @min-[56rem]:sticky @min-[56rem]:top-[calc(var(--admin-header-offset)+1rem)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">Попередній перегляд</p>
        <Button type="button" variant="outline" disabled={!preview?.html} onClick={() => onExpandedChange(true)}>
          Розгорнути перегляд
        </Button>
      </div>
      <div className="min-w-0 space-y-1">
        <p className="text-sm">
          <span className="text-muted-foreground">Тема: </span>
          {preview?.subject || (loading ? 'Готуємо перегляд…' : '—')}
        </p>
        <p className="text-sm">
          <span className="text-muted-foreground">Текст попереднього перегляду: </span>
          {preheader || (loading ? '…' : '—')}
        </p>
      </div>
      <PreviewFrame html={preview?.html} loading={loading} error={error} title="Попередній перегляд листа" />
      <Dialog open={expanded} onOpenChange={onExpandedChange}>
        <DialogContent className="flex max-h-[min(94dvh,calc(100dvh-1rem))] w-[calc(100%-1rem)] max-w-5xl flex-col overflow-hidden p-4 sm:p-6">
          <DialogHeader className="mb-3 shrink-0">
            <DialogTitle>Попередній перегляд</DialogTitle>
            <DialogDescription>
              {preview?.subject ? `Тема: ${preview.subject}` : 'Перегляд листа з поточними налаштуваннями.'}
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 min-w-0 flex-1">
            <PreviewFrame html={preview?.html} loading={loading} error={error} title="Розгорнутий перегляд листа" tall />
          </div>
        </DialogContent>
      </Dialog>
    </aside>
  )
}

function PreviewFrame({
  html,
  loading,
  error,
  title,
  tall = false,
}: {
  html: string | undefined
  loading: boolean
  error: string | null
  title: string
  tall?: boolean
}) {
  const frameClass = tall
    ? 'h-[min(72dvh,48rem)] min-h-[20rem] w-full max-w-full rounded-md border border-border bg-white'
    : 'h-[min(40rem,70vh)] min-h-[24rem] w-full max-w-full rounded-md border border-border bg-white'

  if (error) {
    return <p className="text-sm text-destructive">{error}</p>
  }
  if (!html) {
    return (
      <div className={`${frameClass} flex items-center justify-center px-4 text-sm text-muted-foreground`}>
        {loading ? 'Готуємо перегляд…' : 'Перегляд з’явиться після завантаження шаблону.'}
      </div>
    )
  }
  return <iframe title={title} sandbox="" tabIndex={-1} className={frameClass} srcDoc={html} />
}

function fieldId(name: FocusedField) {
  if (name === 'subject') return 'email-subject'
  if (name === 'heading') return 'email-heading'
  if (name === 'body') return 'email-body'
  return 'email-signature'
}

function contentOf(detail: EmailTemplateDetail): Draft {
  return {
    subject: detail.subject,
    heading: detail.heading,
    body: detail.body,
    ctaLabel: detail.ctaLabel,
    signature: detail.signature,
  }
}

function BrandingPanel({ canEdit, onDirtyChange }: { canEdit: boolean; onDirtyChange: (dirty: boolean) => void }) {
  const queryClient = useQueryClient()
  const branding = useQuery({
    queryKey: ['email-branding'],
    queryFn: ({ signal }) => getEmailBranding(signal),
    staleTime: CATALOG_STALE_TIME,
  })
  const [draft, setDraft] = useState<EmailBranding | null>(null)
  const [baseline, setBaseline] = useState('')
  const [busy, setBusy] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    if (!branding.data) return
    setDraft(branding.data)
    setBaseline(brandingKey(branding.data))
  }, [branding.data])

  const dirty = draft ? brandingKey(draft) !== baseline : false
  const files = useMemo(() => branding.data?.approvedLogoFiles.join(' або ') ?? '', [branding.data])

  useEffect(() => {
    onDirtyChange(dirty)
    return () => onDirtyChange(false)
  }, [dirty, onDirtyChange])

  async function save() {
    if (!draft || busy) return
    setBusy(true)
    setSaveError(null)
    try {
      const saved = await updateEmailBranding({
        logoUrl: draft.logoUrl?.trim() || null,
        colorWood: draft.colorWood,
        colorClay: draft.colorClay,
        colorLinen: draft.colorLinen,
        colorBeige: draft.colorBeige,
        websiteUrl: draft.websiteUrl?.trim() || null,
        instagramUrl: draft.instagramUrl?.trim() || null,
        signature: draft.signature?.trim() || null,
      })
      setDraft(saved)
      setBaseline(brandingKey(saved))
      await queryClient.invalidateQueries({ queryKey: ['email-branding'] })
      toast.success('Оформлення збережено')
    } catch (error) {
      const message = errorMessage(error)
      setSaveError(message)
      toast.error(message)
    } finally {
      setBusy(false)
    }
  }

  if (branding.isLoading) return <LoadingState />
  if (branding.isError) return <p className="text-sm text-destructive">{errorMessage(branding.error)}</p>
  if (!draft) return null

  return (
    <section className="min-w-0 space-y-4">
      <p className="text-sm text-muted-foreground">
        Назва, телефон і пошта беруться з картки готелю. Тут лише оформлення листів.
      </p>
      <p className="text-sm text-muted-foreground">
        {dirty ? 'Незбережені зміни' : draft.updatedAt ? 'Змінене оформлення' : 'Стандартне оформлення'}
      </p>
      {saveError ? <p className="text-sm text-destructive">{saveError}</p> : null}
      <Field label="Назва готелю" htmlFor="brand-name">
        <Input id="brand-name" value={draft.displayName} readOnly />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Телефон" htmlFor="brand-phone">
          <Input id="brand-phone" value={draft.phone ?? ''} readOnly />
        </Field>
        <Field label="Електронна пошта" htmlFor="brand-email">
          <Input id="brand-email" value={draft.email ?? ''} readOnly />
        </Field>
      </div>
      <Field label="Логотип" htmlFor="brand-logo" hint={`Лише https-адреса файлу ${files}. Порожнє поле використовує офіційний логотип із публічної адреси сайту.`}>
        <Input
          id="brand-logo"
          value={draft.logoUrl ?? ''}
          readOnly={!canEdit}
          onChange={(event) => setDraft({ ...draft, logoUrl: event.target.value })}
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <ColorField label="Дерево" value={draft.colorWood} readOnly={!canEdit} onChange={(colorWood) => setDraft({ ...draft, colorWood })} />
        <ColorField label="Глина" value={draft.colorClay} readOnly={!canEdit} onChange={(colorClay) => setDraft({ ...draft, colorClay })} />
        <ColorField label="Льон" value={draft.colorLinen} readOnly={!canEdit} onChange={(colorLinen) => setDraft({ ...draft, colorLinen })} />
        <ColorField label="Беж" value={draft.colorBeige} readOnly={!canEdit} onChange={(colorBeige) => setDraft({ ...draft, colorBeige })} />
      </div>
      <Field label="Сайт" htmlFor="brand-site" hint="https-адреса. Порожнє поле прибирає посилання з підвалу.">
        <Input
          id="brand-site"
          value={draft.websiteUrl ?? ''}
          readOnly={!canEdit}
          onChange={(event) => setDraft({ ...draft, websiteUrl: event.target.value })}
        />
      </Field>
      <Field label="Instagram" htmlFor="brand-instagram">
        <Input
          id="brand-instagram"
          value={draft.instagramUrl ?? ''}
          readOnly={!canEdit}
          onChange={(event) => setDraft({ ...draft, instagramUrl: event.target.value })}
        />
      </Field>
      <Field label="Підпис за замовчуванням" htmlFor="brand-signature" hint="Не підставляється в листи з кодом. Кожен шаблон має власний підпис.">
        <Textarea
          id="brand-signature"
          className="min-h-20"
          value={draft.signature ?? ''}
          readOnly={!canEdit}
          onChange={(event) => setDraft({ ...draft, signature: event.target.value })}
        />
      </Field>
      {canEdit ? (
        <div className="sticky bottom-0 -mx-4 border-t border-border bg-surface px-4 py-3 sm:-mx-6 sm:px-6">
          <Button type="button" disabled={!dirty || busy} loading={busy} onClick={() => void save()}>
            {busy ? 'Збереження…' : 'Зберегти зміни'}
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Перегляд доступний. Змінювати оформлення можуть адміністратори.</p>
      )}
    </section>
  )
}

function brandingKey(value: EmailBranding) {
  return [value.logoUrl, value.colorWood, value.colorClay, value.colorLinen, value.colorBeige, value.websiteUrl, value.instagramUrl, value.signature].join('|')
}

function ColorField({
  label,
  value,
  readOnly,
  onChange,
}: {
  label: string
  value: string
  readOnly: boolean
  onChange: (value: string) => void
}) {
  const id = `brand-color-${label}`
  return (
    <Field label={label} htmlFor={id}>
      <div className="flex min-w-0 gap-2">
        <input
          aria-label={label}
          className="size-11 shrink-0 rounded-md border border-border bg-surface"
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#5b382b'}
          disabled={readOnly}
          onChange={(event) => onChange(event.target.value)}
        />
        <Input id={id} value={value} readOnly={readOnly} onChange={(event) => onChange(event.target.value)} />
      </div>
    </Field>
  )
}
