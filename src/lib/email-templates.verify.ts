/**
 * Email template settings stay a hotel-staff editor, not a viewport QA tool.
 * Run: npx --yes tsx src/lib/email-templates.verify.ts
 */
import { readFileSync } from 'node:fs'
import { EMAIL_TEMPLATE_GROUPS, EMAIL_TEMPLATE_KEYS, isSupportedEmailTemplateKey } from './email-template-registry.ts'

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message)
}

const page = readFileSync(new URL('../pages/settings/EmailTemplatesPage.tsx', import.meta.url), 'utf8')
const settings = readFileSync(new URL('../pages/settings/SettingsPage.tsx', import.meta.url), 'utf8')
const api = readFileSync(new URL('../api/email-templates.ts', import.meta.url), 'utf8')
const registry = readFileSync(new URL('./email-template-registry.ts', import.meta.url), 'utf8')

assert(EMAIL_TEMPLATE_KEYS.length === 8, 'all eight templates stay registered')
assert(
  EMAIL_TEMPLATE_GROUPS.flatMap((group) => [...group.keys]).join(',') === EMAIL_TEMPLATE_KEYS.join(','),
  'selector groups cover every registered template once',
)
assert(EMAIL_TEMPLATE_GROUPS.some((group) => group.labelUk === 'Службові повідомлення' && group.keys.includes('contact.inbox')), 'contact inbox is a service message')
assert(isSupportedEmailTemplateKey('staff.password_reset'), 'password reset stays supported')

assert(page.includes('Налаштуйте повідомлення, які отримують гості та співробітники DAKH.'), 'section copy is concise')
assert(page.includes('SelectGroup') && page.includes('SelectLabel'), 'templates use one grouped selector')
assert(registry.includes('Для гостей') && registry.includes('Для співробітників') && registry.includes('Службові повідомлення'), 'selector groups use staff language')
assert(page.includes('EMAIL_TEMPLATE_GROUPS'), 'selector reads the grouped registry')
assert(!page.includes('TabsTrigger'), 'secondary audience tabs are removed')
assert(page.includes('Оформлення листів'), 'branding is a labelled secondary action')
assert(page.includes('Зберегти зміни'), 'save uses the staff action label')
assert(page.includes('Надіслати тестовий лист'), 'test email uses the staff action label')
assert(page.includes('Відновити стандартний текст'), 'restore uses the staff action label')
assert(page.includes('Стандартний шаблон') && page.includes('Змінений шаблон') && page.includes('Незбережені зміни'), 'one template state is shown')
assert(!page.includes('Стандартний текст DAKH. Стандартний текст DAKH.'), 'duplicate default status is gone')
assert(page.includes('Текст попереднього перегляду'), 'preview text uses staff language')
assert(!page.includes('Прехедер'), 'technical preheader label is gone')
assert(!page.includes('Комп’ютер') && !page.includes("'768'") && !page.includes('PREVIEW_WIDTH'), 'viewport width controls are removed')
assert(page.includes('sandbox=""'), 'preview iframe stays sandboxed')
assert(page.includes('previewEmailTemplate'), 'preview still uses the backend HTML')
assert(page.includes('350'), 'preview debounce stays')
assert(page.includes('signal'), 'preview requests can be cancelled')
assert(page.includes('useBlocker(!embedded && dirty)'), 'standalone email drafts still block navigation')
assert(page.includes('onDirtyChange?.(dirty)'), 'embedded email drafts report unsaved changes to settings')
assert(page.includes('Адресу кнопки задає система'), 'CTA URL stays system-controlled')
assert(page.includes('settings.read') && page.includes('settings.update'), 'permission gates stay')
assert(page.includes('@container') && page.includes('minmax(0,'), 'layout follows the content container')
assert(page.includes('Розгорнути перегляд'), 'optional expanded preview stays available')
assert(settings.includes('EmailTemplatesPanel embedded'), 'templates stay inside settings')
assert(settings.includes("label: 'Шаблони листів'"), 'primary settings tab stays')
assert(api.includes('/api/admin/email-templates/${encodeURIComponent(key)}/preview'), 'preview contract is unchanged')
assert(api.includes('signal?: AbortSignal'), 'preview accepts cancellation without changing the payload')
assert(registry.includes('contact.inbox'), 'service template key is unchanged')
assert(!page.includes('src/lib/email-html') && !page.includes('renderEmail'), 'CRM does not add a second email renderer')

console.log('PASS: email template settings stay a staff editor')
