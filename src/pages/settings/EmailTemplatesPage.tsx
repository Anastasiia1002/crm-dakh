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
  type EmailAudience,
  type EmailBranding,
  type EmailLocale,
  type EmailTemplateContent,
  type EmailTemplateDetail,
} from '@/api/email-templates'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { LoadingState } from '@/components/ui/states'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/hooks/useAuth'
import { isSupportedEmailTemplateKey } from '@/lib/email-template-registry'
import { ApiError } from '@/lib/api-error'
import { errorMessage } from '@/lib/errors'
import { hasPermission } from '@/lib/permissions'
import { CATALOG_STALE_TIME } from '@/lib/queryClient'

type Draft = EmailTemplateContent
type FocusedField = 'subject' | 'heading' | 'body' | 'signature'
type PreviewMode = 'desktop' | '768' | '600' | '430' | '390' | '375' | '320'

const PREVIEW_WIDTH: Record<PreviewMode, string> = {
  desktop: '100%',
  '768': '768px',
  '600': '600px',
  '430': '430px',
  '390': '390px',
  '375': '375px',
  '320': '320px',
}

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
  if (!updatedAt) return 'Стандартний текст DAKH. Змін ще не зберігали.'
  const when = new Date(updatedAt).toLocaleString('uk-UA', { dateStyle: 'medium', timeStyle: 'short' })
  return updatedByName ? `Змінено ${when}, ${updatedByName}` : `Змінено ${when}`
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

export function EmailTemplatesPage() {
  return <Navigate to="/admin/settings?tab=email" replace />
}

export function EmailTemplatesPanel({ embedded = false }: { embedded?: boolean }) {
  const { user } = useAuth()
  const canRead = hasPermission(user, 'settings.read')
  const canEdit = hasPermission(user, 'settings.update')
  const list = useQuery({
    queryKey: ['email-templates'],
    queryFn: ({ signal }) => listEmailTemplates(signal),
    enabled: canRead,
    staleTime: CATALOG_STALE_TIME,
  })
  const [audience, setAudience] = useState<EmailAudience | 'branding'>('guest')
  const templates = (list.data?.templates ?? []).filter(
    (item) => isSupportedEmailTemplateKey(item.key) && (audience === 'branding' ? false : item.audience === audience),
  )
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [locale, setLocale] = useState<EmailLocale>('uk')
  const [dirty, setDirty] = useState(false)
  const [pending, setPending] = useState<{ key?: string; locale?: EmailLocale; audience?: EmailAudience | 'branding' } | null>(null)
  const blocker = useBlocker(dirty)
  const activeKey = selectedKey && templates.some((item) => item.key === selectedKey) ? selectedKey : (templates[0]?.key ?? null)

  useEffect(() => {
    if (!dirty) return
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [dirty])

  function applyChange(next: { key?: string; locale?: EmailLocale; audience?: EmailAudience | 'branding' }) {
    setDirty(false)
    if (next.audience) setAudience(next.audience)
    if (next.key) setSelectedKey(next.key)
    if (next.locale) setLocale(next.locale)
    setPending(null)
  }

  function requestChange(next: { key?: string; locale?: EmailLocale; audience?: EmailAudience | 'branding' }) {
    if (dirty) setPending(next)
    else applyChange(next)
  }

  if (!canRead) {
    return (
      <div className="max-w-3xl">
        <PageHeader title="Шаблони листів" description="Недостатньо прав, щоб переглядати шаблони." />
      </div>
    )
  }

  return (
    <div className="max-w-6xl space-y-6">
      {embedded ? (
        <p className="max-w-3xl text-sm text-muted-foreground">
          Тексти наявних листів DAKH. Посилання безпеки, коди та адреси кнопок формує система.
        </p>
      ) : (
        <PageHeader
          title="Шаблони листів"
          description="Тексти наявних листів DAKH. Посилання безпеки, коди та адреси кнопок формує система."
          actions={
            <Button variant="outline" asChild>
              <Link to="/admin/settings">До налаштувань</Link>
            </Button>
          }
        />
      )}
      <Tabs
        value={audience}
        onValueChange={(value) => {
          if (value === audience) return
          requestChange({ audience: value as EmailAudience | 'branding' })
        }}
      >
        <TabsList>
          <TabsTrigger value="guest">Для гостей</TabsTrigger>
          <TabsTrigger value="staff">Для співробітників</TabsTrigger>
          <TabsTrigger value="branding">Оформлення</TabsTrigger>
        </TabsList>
      </Tabs>
      {list.isLoading ? <LoadingState /> : null}
      {list.isError ? <p className="text-sm text-destructive">{errorMessage(list.error)}</p> : null}
      {audience === 'branding' ? (
        <BrandingPanel canEdit={canEdit} onDirtyChange={setDirty} />
      ) : activeKey ? (
        <TemplateEditor
          key={`${activeKey}:${locale}`}
          templateKey={activeKey}
          templates={templates}
          locale={locale}
          canEdit={canEdit}
          actorEmail={user?.email ?? ''}
          onDirtyChange={setDirty}
          onSelectKey={(key) => {
            if (key !== activeKey) requestChange({ key })
          }}
          onSelectLocale={(next) => {
            if (next !== locale) requestChange({ locale: next })
          }}
        />
      ) : list.data ? (
        <p className="text-sm text-muted-foreground">Шаблонів у цій групі немає.</p>
      ) : null}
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
  templates,
  locale,
  canEdit,
  actorEmail,
  onDirtyChange,
  onSelectKey,
  onSelectLocale,
}: {
  templateKey: string
  templates: { key: string; titleUk: string; descriptionUk: string; ctaApplicable: boolean }[]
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
  const [previewMode, setPreviewMode] = useState<PreviewMode>('desktop')
  const [previewSource, setPreviewSource] = useState<Draft>(emptyDraft)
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
    queryFn: () => previewEmailTemplate(templateKey, locale, previewSource),
    enabled: Boolean(detail.data) && previewSource.subject.length > 0,
  })

  const summary = templates.find((item) => item.key === templateKey)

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
    setBusy('save')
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
      toast.error(errorMessage(error))
    } finally {
      setBusy(null)
    }
  }

  async function restore() {
    setBusy('restore')
    try {
      const saved = await restoreEmailTemplate(templateKey, locale)
      const next = contentOf(saved)
      setDraft(next)
      setBaseline(next)
      setLoaded(`${saved.key}:${saved.locale}:${saved.updatedAt ?? 'default'}:${saved.customized}`)
      setRestoreOpen(false)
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
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,420px)]">
      <section className="space-y-4 rounded-md border border-border bg-surface p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Лист" htmlFor="email-template">
            <select
              id="email-template"
              className="h-11 w-full rounded-md border border-border bg-surface px-3 text-sm"
              value={templateKey}
              onChange={(event) => onSelectKey(event.target.value)}
            >
              {templates.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.titleUk}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Мова" htmlFor="email-locale">
            <select
              id="email-locale"
              className="h-11 w-full rounded-md border border-border bg-surface px-3 text-sm"
              value={locale}
              onChange={(event) => onSelectLocale(event.target.value as EmailLocale)}
            >
              <option value="uk">Українська</option>
              <option value="en">English</option>
            </select>
          </Field>
        </div>
        {summary ? <p className="text-sm text-muted-foreground">{summary.descriptionUk}</p> : null}
        <p className="text-xs text-muted-foreground">
          Системний шаблон DAKH. Можна змінювати тему, заголовок, текст, підпис кнопки і підпис листа. Логотип, картки з даними, коди, адреси кнопок і службові попередження формує система.
        </p>
        {detail.isLoading ? <LoadingState /> : null}
        {detail.isError ? <p className="text-sm text-destructive">{errorMessage(detail.error)}</p> : null}
        {detail.data ? (
          <>
            <p className="text-xs text-muted-foreground">
              {detail.data.customized ? 'Збережена версія готелю. ' : 'Стандартний текст DAKH. '}
              {stamp(detail.data.updatedAt, detail.data.updatedByName)}
            </p>
            {missingRequiredVariables(detail.data, draft).length > 0 ? (
              <p className="text-sm text-destructive">
                Бракує обов’язкових змінних:{' '}
                {missingRequiredVariables(detail.data, draft)
                  .map((variable) => variable.labelUk)
                  .join(', ')}
                .
              </p>
            ) : null}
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
            <Field label="Текст" htmlFor="email-body" hint="Кожен рядок лишається окремим абзацом. Порожній рядок зі змінною прибирається, якщо значення немає.">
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
              <p className="mb-2 text-sm font-medium">Змінні</p>
              <div className="flex flex-wrap gap-2">
                {detail.data.variables.map((variable) => (
                  <Button
                    key={variable.key}
                    type="button"
                    size="sm"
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
                <Button type="button" disabled={!dirty || busy !== null} onClick={() => void save()}>
                  {busy === 'save' ? 'Збереження…' : 'Зберегти'}
                </Button>
                <Button type="button" variant="outline" disabled={busy !== null} onClick={() => setRestoreOpen(true)}>
                  Повернути стандарт
                </Button>
                <Button type="button" variant="secondary" disabled={dirty || busy !== null} onClick={() => void sendTest()}>
                  {busy === 'test' ? 'Надсилання…' : 'Тестовий лист собі'}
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
      <aside className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium">Попередній перегляд</p>
          <div className="flex flex-wrap justify-end gap-1">
            {([
              ['desktop', 'Комп’ютер'],
              ['768', '768'],
              ['600', '600'],
              ['430', '430'],
              ['390', '390'],
              ['375', '375'],
              ['320', '320'],
            ] as const).map(([mode, label]) => (
              <Button
                key={mode}
                type="button"
                size="sm"
                variant={previewMode === mode ? 'default' : 'outline'}
                aria-pressed={previewMode === mode}
                onClick={() => setPreviewMode(mode)}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Тема: {preview.data?.subject ?? '…'}</p>
        <p className="text-xs text-muted-foreground">Прехедер: {previewPreheader(preview.data?.html) || '…'}</p>
        <div className="mx-auto max-w-full overflow-x-auto" style={{ width: PREVIEW_WIDTH[previewMode] }}>
          <iframe
            title="Попередній перегляд листа"
            sandbox=""
            className="h-[640px] w-full rounded-md border border-border bg-white"
            srcDoc={preview.data?.html ?? '<p style="font-family:Georgia,serif;padding:24px">Готуємо перегляд…</p>'}
          />
        </div>
        {preview.isError ? <p className="text-sm text-destructive">{errorMessage(preview.error)}</p> : null}
      </aside>
      <Dialog open={restoreOpen} onOpenChange={setRestoreOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Повернути стандартний текст?</DialogTitle>
            <DialogDescription>Збережена версія цієї мови буде видалена. Інша мова лишиться без змін.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRestoreOpen(false)}>
              Скасувати
            </Button>
            <Button type="button" disabled={busy !== null} onClick={() => void restore()}>
              Повернути
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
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
    if (!draft) return
    setBusy(true)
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
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  if (branding.isLoading) return <LoadingState />
  if (branding.isError) return <p className="text-sm text-destructive">{errorMessage(branding.error)}</p>
  if (!draft) return null

  return (
    <section className="max-w-3xl space-y-4 rounded-md border border-border bg-surface p-4">
      <p className="text-sm text-muted-foreground">
        Назва, телефон і пошта беруться з картки готелю. Тут лише оформлення листів. Дані Brevo тут не показуються.
      </p>
      <p className="text-xs text-muted-foreground">
        {draft.updatedAt
          ? stamp(draft.updatedAt, draft.updatedByName)
          : 'Стандартні кольори DAKH. Змін ще не зберігали.'}
      </p>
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
        <Button type="button" disabled={!dirty || busy} onClick={() => void save()}>
          {busy ? 'Збереження…' : 'Зберегти оформлення'}
        </Button>
      ) : null}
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
      <div className="flex gap-2">
        <input
          aria-label={label}
          className="size-11 rounded-md border border-border bg-surface"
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
