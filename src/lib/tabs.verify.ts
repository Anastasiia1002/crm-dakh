/**
 * Shared staff tabs keep a visible active state and a 44px target.
 * Run: npx --yes tsx src/lib/tabs.verify.ts
 */
import { readFileSync } from 'node:fs'

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message)
}

const tabs = readFileSync(new URL('../components/ui/tabs.tsx', import.meta.url), 'utf8')
const users = readFileSync(new URL('../pages/users/UsersPage.tsx', import.meta.url), 'utf8')
const accommodations = readFileSync(new URL('../pages/accommodations/AccommodationsPage.tsx', import.meta.url), 'utf8')
const rates = readFileSync(new URL('../pages/rates/RatesPage.tsx', import.meta.url), 'utf8')

assert(tabs.includes('min-h-11'), 'tab triggers stay at least 44px high')
assert(tabs.includes('overflow-x-auto'), 'tab lists can scroll on small screens')
assert(tabs.includes('border-b border-border'), 'inactive tabs share one baseline')
assert(tabs.includes('inset_0_-3px_0_0'), 'the active tab uses a 3px indicator')
assert(tabs.includes('data-[state=active]:shadow-[inset_0_-3px_0_0_var(--primary)]'), 'the indicator is wood')
assert(tabs.includes('data-[state=active]:text-primary'), 'the active label is wood')
assert(tabs.includes('data-[state=active]:font-semibold'), 'the active label is 600')
assert(tabs.includes('data-[state=active]:bg-primary/10'), 'the active tab has a 10% wood wash')
assert(tabs.includes('text-muted-foreground'), 'inactive tabs stay muted')
assert(tabs.includes('shadow-[inset_0_-3px_0_0_transparent]'), 'inactive tabs have no individual underline')
assert(tabs.includes('hover:bg-primary/5'), 'inactive tabs have a hover wash')
assert(tabs.includes('focus-visible:ring-2'), 'keyboard focus is visible')
assert(users.includes('TabsTrigger'), 'users / invitations / audit use the shared tabs')
assert(users.includes('USERS_PAGE_TAB_LABEL'), 'users tab labels stay permission-gated')
assert(users.includes('scrollIntoView'), 'the active users tab stays visible on a narrow screen')
assert(users.includes('Гортайте розділи вбік'), 'overflowing users tabs stay discoverable')
assert(users.includes('Розділи користувачів'), 'users tabs have an accessible name')
assert(users.includes('min-h-11') || tabs.includes('min-h-11'), 'users tab targets stay at least 44px')
assert(accommodations.includes('TabsTrigger'), 'accommodation kind tabs use the shared component')
assert(rates.includes('TabsTrigger'), 'Ціни uses the shared tabs')
assert(rates.includes('>Поточні ціни<'), 'Ціни keeps Поточні ціни')
assert(rates.includes('>Знижки<'), 'Ціни shows Знижки beside current prices')
assert(rates.includes("tab === 'discounts'"), 'discounts tab is addressable')

const settings = readFileSync(new URL('../pages/settings/SettingsPage.tsx', import.meta.url), 'utf8')
const email = readFileSync(new URL('../pages/settings/EmailTemplatesPage.tsx', import.meta.url), 'utf8')
assert(settings.includes('TabsTrigger'), 'settings uses the shared tabs')
assert(settings.includes("label: 'Загальні'"), 'settings opens on the general tab label')
assert(settings.includes("label: 'Бронювання'"), 'booking settings stay on their own tab')
assert(settings.includes("label: 'Шаблони листів'"), 'email templates are a settings tab')
assert(settings.includes("label: 'Інтеграції'"), 'payment status stays on the integrations tab')
assert(settings.includes("parseSettingsTab"), 'an unknown tab falls back to the default')
assert(settings.includes(": 'general'"), 'the default settings tab is general')
assert(settings.includes("tab === 'general' || tab === 'integrations'"), 'hotel settings load only for the tabs that show them')
assert(settings.includes("enabled: canRead && tab === 'booking'"), 'booking and cancellation requests wait for that tab')
assert(settings.includes('EmailTemplatesPanel embedded'), 'email templates render inside the settings tab')
assert(settings.includes("tab === 'email' && emailDirty"), 'leaving dirty email templates asks first')
assert(settings.includes('useBlocker(canRead && sectionDirty)'), 'leaving a dirty hotel or booking tab asks first')
assert(email.includes('Navigate to="/admin/settings?tab=email"'), 'the previous email templates address opens that tab')
const emailRegistry = readFileSync(new URL('./email-template-registry.ts', import.meta.url), 'utf8')
assert(email.includes('EMAIL_TEMPLATE_GROUPS') && email.includes('SelectGroup'), 'email templates stay grouped in one selector')
assert(emailRegistry.includes('Для гостей') && emailRegistry.includes('Для співробітників') && emailRegistry.includes('Службові повідомлення'), 'email selector groups use staff language')
assert(email.includes('Оформлення листів'), 'branding stays available as a secondary action')
assert(!email.includes('TabsTrigger value="guest"') && !email.includes('TabsTrigger value="branding"'), 'email audience and branding tabs are gone')
assert(email.includes('useBlocker(!embedded && dirty)'), 'email drafts still block navigation')

console.log('PASS: shared tabs show a visible active state')
