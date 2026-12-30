import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ApiError } from './api-error.ts'
import {
  ceilingBlockedReviewSettings,
  deliveryBlockedReviewSettings,
  disabledReviewSettings,
  legacyReviewSettingsBody,
  missingProviderReviewSettings,
} from './review-settings.fixtures.ts'
import { hasPermission } from './permissions.ts'
import {
  DISABLE_AUTOMATION_COPY,
  ENABLE_AUTOMATION_COPY,
  buildReviewSettingsPatch,
  parseReviewSettings,
  reviewSaveErrorMessage,
  reviewSaveIntent,
  reviewSettingsFormSchema,
  hotelReviewAutomationDisabled,
  reviewStatusMessages,
} from './review-settings.ts'

const disabled = parseReviewSettings(disabledReviewSettings)
assert.equal(hotelReviewAutomationDisabled(disabled), true)
assert.equal(disabled.contract, 'owner')
if (disabled.contract === 'owner') {
  assert.equal(disabled.preference.hotelInvitesEnabled, false)
  assert.equal(disabled.preference.hotelAutomationActivatedAt, null)
  const messages = reviewStatusMessages(disabled)
  assert.equal(messages.some((line) => line.includes('Працює')), false)
  assert.ok(messages.some((line) => line.includes('Автоматичні запити відгуків після виїзду вимкнено.')))
  assert.ok(messages.some((line) => line.includes('Автоматичні запити зараз недоступні.')))
  assert.equal(messages.some((line) => /планувальник|системн|Viber|HOTEL_REVIEW|encryption/i.test(line)), false)
}

const deliveryBlocked = parseReviewSettings(deliveryBlockedReviewSettings)
assert.equal(deliveryBlocked.contract, 'owner')
if (deliveryBlocked.contract === 'owner') {
  const messages = reviewStatusMessages(deliveryBlocked)
  assert.ok(messages.includes('Автоматизацію налаштовано, але надсилання листів ще не активовано.'))
  assert.ok(messages.includes('Доступний канал: email. Фактичну доставку в скриньку ще не підтверджено.'))
  assert.ok(messages.includes('Автоматичні запити зараз недоступні.'))
  assert.equal(messages.some((line) => line === 'Працює'), false)
  assert.equal(deliveryBlocked.effective.hotelDelivery, false)
  assert.equal(deliveryBlocked.effective.hotelScheduling, true)
}

const ceiling = parseReviewSettings(ceilingBlockedReviewSettings)
assert.equal(ceiling.contract, 'owner')
if (ceiling.contract === 'owner') {
  const messages = reviewStatusMessages(ceiling)
  assert.ok(messages.includes('Готельні автоматичні запити зараз обмежені і не можуть стартувати.'))
  assert.ok(messages.includes('Автоматичні запити зараз недоступні.'))
  assert.equal(ceiling.effective.hotelScheduling, false)
  assert.equal(ceiling.preference.hotelInvitesEnabled, true)
}

const missingProvider = parseReviewSettings(missingProviderReviewSettings)
assert.equal(missingProvider.contract, 'owner')
if (missingProvider.contract === 'owner') {
  assert.ok(reviewStatusMessages(missingProvider).includes('Канал email ще не готовий.'))
  assert.equal(missingProvider.provider.viber, 'unavailable')
}

const legacy = parseReviewSettings(legacyReviewSettingsBody)
assert.equal(legacy.contract, 'legacy')
if (legacy.contract === 'legacy') {
  assert.equal(legacy.hotelInvitesEnabled, false)
  assert.equal(legacy.hotelDelayHours, 3)
}

assert.equal(parseReviewSettings({ preference: { persisted: true } }).contract, 'unsupported')
assert.equal(parseReviewSettings(null).contract, 'unsupported')

const unknownScheduler = structuredClone(deliveryBlockedReviewSettings)
unknownScheduler.effective = { ...unknownScheduler.effective, externalScheduler: 'unavailable' as 'unknown' }
assert.equal(parseReviewSettings(unknownScheduler).contract, 'unsupported')

assert.equal(reviewSaveIntent(false, true), 'enable')
assert.equal(reviewSaveIntent(true, false), 'disable')
assert.equal(reviewSaveIntent(true, true), 'save')
assert.equal(reviewSettingsFormSchema.safeParse({ hotelInvitesEnabled: true, hotelDelayHours: '0', invitationTtlDays: '14' }).success, false)
assert.equal(reviewSettingsFormSchema.safeParse({ hotelInvitesEnabled: true, hotelDelayHours: '73', invitationTtlDays: '14' }).success, false)
assert.equal(reviewSettingsFormSchema.safeParse({ hotelInvitesEnabled: true, hotelDelayHours: '3', invitationTtlDays: '0' }).success, false)
assert.equal(reviewSettingsFormSchema.safeParse({ hotelInvitesEnabled: true, hotelDelayHours: '3', invitationTtlDays: '91' }).success, false)
assert.equal(reviewSettingsFormSchema.safeParse({ hotelInvitesEnabled: true, hotelDelayHours: '3.5', invitationTtlDays: '14' }).success, false)
assert.equal(reviewSettingsFormSchema.safeParse({ hotelInvitesEnabled: false, hotelDelayHours: '3', invitationTtlDays: '30' }).success, true)

const patch = buildReviewSettingsPatch({ hotelInvitesEnabled: true, hotelDelayHours: '5', invitationTtlDays: '14' })
assert.deepEqual(patch, { hotelInvitesEnabled: true, hotelDelayHours: 5, invitationTtlDays: 14 })
assert.equal('restaurantInvitesEnabled' in patch, false)
assert.equal('hotelAutomationActivatedAt' in patch, false)
assert.equal('deliveryEnabled' in patch, false)

assert.equal(reviewSaveErrorMessage(new ApiError('Сесія недійсна', 401, 'INVALID_SESSION')), 'Сесія недійсна. Увійдіть знову.')
assert.equal(reviewSaveErrorMessage(new ApiError('Недостатньо прав', 403, 'FORBIDDEN')), 'Недостатньо прав для зміни налаштувань')
assert.equal(reviewSaveErrorMessage(new ApiError('Некоректні дані запиту', 400, 'VALIDATION_ERROR')), 'Некоректні дані запиту')
assert.match(ENABLE_AUTOMATION_COPY, /Попередні виїзди не отримають запрошення/)
assert.match(DISABLE_AUTOMATION_COPY, /вручну/)
assert.match(DISABLE_AUTOMATION_COPY, /відкликати не можна/)
assert.doesNotMatch(DISABLE_AUTOMATION_COPY, /не впливає на ручні/)

assert.equal(hasPermission({ role: 'receptionist', permissions: ['reviews.read'] }, 'reviews.read'), true)
assert.equal(hasPermission({ role: 'receptionist', permissions: ['reviews.read'] }, 'settings.update'), false)
assert.equal(hasPermission({ role: 'owner', permissions: ['reviews.read'] }, 'settings.update'), false)
assert.equal(hasPermission({ role: 'receptionist', permissions: ['reviews.read', 'settings.update'] }, 'settings.update'), true)
assert.equal(hasPermission('manager', 'reviews.read'), true)
assert.equal(hasPermission('manager', 'settings.update'), false)
assert.equal(hasPermission('admin', 'settings.update'), true)
assert.equal(hasPermission('receptionist', 'settings.update'), false)

const page = readFileSync(new URL('../pages/reviews/ReviewSettingsPage.tsx', import.meta.url), 'utf8')
const api = readFileSync(new URL('../api/reviews.ts', import.meta.url), 'utf8')
assert.match(page, /Автоматичні запити відгуків після виїзду/)
assert.match(page, /Затримка після виїзду/)
assert.match(page, /Термін дії посилання/)
assert.match(page, /Є незбережені зміни/)
assert.match(page, /Автоматичні запрошення ресторану ще недоступні/)
assert.match(page, /Доступний канал: email/)
assert.doesNotMatch(page, /Viber|планувальник|системним перемикачем|HOTEL_REVIEW|REVIEW_INVITE/)
assert.match(page, /Запрошення надсилаються українською/)
assert.doesNotMatch(page, /Працює/)
assert.doesNotMatch(page, /мова гостя|guestLanguage|language selector/i)
assert.match(page, /цей сервер ще не приймає збереження/i)
assert.match(api, /method: 'PATCH'/)
assert.match(api, /restaurantInvitesEnabled === true/)
assert.match(readFileSync(new URL('../hooks/useReviewSettings.ts', import.meta.url), 'utf8'), /reviewInvitationsQueryKey/)
assert.match(readFileSync(new URL('../router/nav.ts', import.meta.url), 'utf8'), /Відгуки/)
assert.match(readFileSync(new URL('../pages/settings/SettingsPage.tsx', import.meta.url), 'utf8'), /instagramReservationMinutes/)

console.log('review settings verified')
