import { z } from 'zod'
import { ApiError } from '@/lib/api-error'
import { errorMessage } from '@/lib/errors'

/** Bounds from the owner-settings API. Do not widen them in the client. */
export const REVIEW_SETTINGS_BOUNDS = {
  hotelDelayHours: { min: 1, max: 72 },
  invitationTtlDays: { min: 1, max: 90 },
  restaurantDelayHours: { min: 1, max: 72 },
  restaurantCooldownDays: { min: 0, max: 365 },
} as const

export type ReviewSettingsPatch = {
  hotelInvitesEnabled?: boolean
  hotelDelayHours?: number
  invitationTtlDays?: number
  restaurantInvitesEnabled?: boolean
  restaurantDelayHours?: number
  restaurantCooldownDays?: number
}

export type OwnerReviewSettings = {
  contract: 'owner'
  preference: {
    persisted: boolean
    hotelInvitesEnabled: boolean
    hotelDelayHours: number
    invitationTtlDays: number
    hotelAutomationActivatedAt: string | null
    restaurantInvitesEnabled: false
    restaurantDelayHours: number
    restaurantCooldownDays: number
  }
  environment: {
    hotelInvitesCeiling: boolean | null
    deliveryEnabled: boolean
    choiceEnabled: boolean
    choiceSyncEnabled: boolean
    workerEnabled: boolean
  }
  effective: {
    hotelScheduling: boolean
    hotelDelivery: boolean
    restaurantScheduling: false
    restaurantDelivery: false
    delivery: boolean
    choiceSync: boolean
    worker: boolean
    inProcessWorker: boolean
    externalScheduler: 'unknown'
    encryptionKeyReady: boolean
    blockedByHotelCeiling: boolean
    blockedByDeliverySwitch: boolean
  }
  provider: {
    email: 'configured' | 'not_configured'
    encryptionKey: 'configured' | 'not_configured'
    viber: 'unavailable'
  }
  workerIntervalSeconds: number
}

/** Deployed read-only settings body from before the owner-settings PATCH. */
export type LegacyReviewSettings = {
  contract: 'legacy'
  hotelInvitesEnabled: boolean
  hotelDelayHours: number
  invitationTtlDays: number
  restaurantInvitesEnabled: boolean
  deliveryEnabled: boolean | null
  automationActivatedAt: string | null
}

export type ParsedReviewSettings = OwnerReviewSettings | LegacyReviewSettings | { contract: 'unsupported' }

export type ReviewSettingsFormValues = {
  hotelInvitesEnabled: boolean
  hotelDelayHours: string
  invitationTtlDays: string
}

const delayBounds = REVIEW_SETTINGS_BOUNDS.hotelDelayHours
const ttlBounds = REVIEW_SETTINGS_BOUNDS.invitationTtlDays

function wholeNumber(min: number, max: number, message: string) {
  return z
    .string()
    .trim()
    .refine((value) => /^\d+$/.test(value) && Number(value) >= min && Number(value) <= max, message)
}

export const reviewSettingsFormSchema = z.object({
  hotelInvitesEnabled: z.boolean(),
  hotelDelayHours: wholeNumber(delayBounds.min, delayBounds.max, `Вкажіть ціле число від ${delayBounds.min} до ${delayBounds.max}`),
  invitationTtlDays: wholeNumber(ttlBounds.min, ttlBounds.max, `Вкажіть ціле число від ${ttlBounds.min} до ${ttlBounds.max}`),
})

export const ENABLE_AUTOMATION_COPY =
  'Запрошення створюватимуться лише для виїздів після ввімкнення. Попередні виїзди не отримають запрошення автоматично. Надсилання листів і далі залежить від готовності доставки.'

export const DISABLE_AUTOMATION_COPY =
  'Будуть скасовані лише автоматичні готельні запрошення зі статусом «заплановано». Запрошення, створені вручну, залишаться запланованими. Запрошення без позначки походження не змінюються. Лист, який провайдер уже прийняв, відкликати не можна. Запрошення, яке ще лише надсилається і не прийняте провайдером, буде скасовано без виклику провайдера.'

const PATCH_KEYS = ['hotelInvitesEnabled', 'hotelDelayHours', 'invitationTtlDays'] as const

export function formValuesFromOwner(settings: OwnerReviewSettings): ReviewSettingsFormValues {
  return {
    hotelInvitesEnabled: settings.preference.hotelInvitesEnabled,
    hotelDelayHours: String(settings.preference.hotelDelayHours),
    invitationTtlDays: String(settings.preference.invitationTtlDays),
  }
}

export function buildReviewSettingsPatch(values: ReviewSettingsFormValues): ReviewSettingsPatch {
  const parsed = reviewSettingsFormSchema.parse(values)
  const patch: ReviewSettingsPatch = {
    hotelInvitesEnabled: parsed.hotelInvitesEnabled,
    hotelDelayHours: Number(parsed.hotelDelayHours),
    invitationTtlDays: Number(parsed.invitationTtlDays),
  }
  if (patch.restaurantInvitesEnabled === true) {
    throw new Error('Restaurant automation cannot be enabled from the CRM')
  }
  const keys = Object.keys(patch)
  if (keys.some((key) => !PATCH_KEYS.includes(key as (typeof PATCH_KEYS)[number]))) {
    throw new Error('Review settings patch contains a field the CRM must not send')
  }
  return patch
}

export function reviewSaveIntent(currentEnabled: boolean, nextEnabled: boolean): 'enable' | 'disable' | 'save' {
  if (!currentEnabled && nextEnabled) return 'enable'
  if (currentEnabled && !nextEnabled) return 'disable'
  return 'save'
}

export function reviewStatusMessages(settings: OwnerReviewSettings): string[] {
  const ready = settings.effective.hotelScheduling && settings.effective.hotelDelivery
  const lines = [
    settings.preference.hotelInvitesEnabled
      ? 'Автоматичні запити відгуків після виїзду увімкнено.'
      : 'Автоматичні запити відгуків після виїзду вимкнено.',
    `Затримка після виїзду: ${settings.preference.hotelDelayHours} год.`,
    settings.provider.email === 'configured'
      ? 'Доступний канал: email. Фактичну доставку в скриньку ще не підтверджено.'
      : 'Канал email ще не готовий.',
    ready ? 'Автоматичні запити готові до роботи.' : 'Автоматичні запити зараз недоступні.',
  ]
  if (!ready) {
    if (!settings.preference.hotelInvitesEnabled) {
      lines.push('Увімкніть автоматичні запити, щоб вони могли стартувати після виїзду.')
    }
    if (settings.preference.hotelInvitesEnabled && settings.effective.blockedByDeliverySwitch) {
      lines.push('Автоматизацію налаштовано, але надсилання листів ще не активовано.')
    }
    if (settings.effective.blockedByHotelCeiling) {
      lines.push('Готельні автоматичні запити зараз обмежені і не можуть стартувати.')
    }
    if (settings.provider.email !== 'configured') {
      lines.push('Поштовий канал ще не налаштовано.')
    }
    if (!settings.effective.encryptionKeyReady) {
      lines.push('Захищене надсилання ще не готове.')
    }
    if (settings.preference.hotelInvitesEnabled && !settings.effective.worker) {
      lines.push('Автоматичне надсилання зараз не виконується.')
    }
  }
  lines.push('Автоматичні запрошення ресторану ще недоступні.')
  return lines
}

export function formatActivation(iso: string | null): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat('uk-UA', {
    timeZone: 'Europe/Kyiv',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function hotelReviewAutomationDisabled(settings: ParsedReviewSettings | undefined) {
  if (!settings || settings.contract === 'unsupported') return null
  if (settings.contract === 'legacy') return !settings.hotelInvitesEnabled
  return !settings.effective.hotelScheduling
}

export function reviewSaveErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Сесія недійсна. Увійдіть знову.'
    if (error.status === 403) return 'Недостатньо прав для зміни налаштувань'
    if (error.status === 400 && error.code === 'RESTAURANT_AUTOMATION_UNAVAILABLE') {
      return 'Автоматичні запрошення ресторану ще недоступні.'
    }
    if (error.status === 400) return error.message || 'Некоректні дані запиту'
  }
  return errorMessage(error)
}

export function parseReviewSettings(body: unknown): ParsedReviewSettings {
  const owner = parseOwner(body)
  if (owner) return owner
  const legacy = parseLegacy(body)
  if (legacy) return legacy
  return { contract: 'unsupported' }
}

function parseOwner(body: unknown): OwnerReviewSettings | null {
  if (!isRecord(body)) return null
  const preference = body.preference
  const environment = body.environment
  const effective = body.effective
  const provider = body.provider
  if (!isRecord(preference) || !isRecord(environment) || !isRecord(effective) || !isRecord(provider)) return null
  if (typeof preference.persisted !== 'boolean') return null
  if (typeof preference.hotelInvitesEnabled !== 'boolean') return null
  if (!isInt(preference.hotelDelayHours, delayBounds.min, delayBounds.max)) return null
  if (!isInt(preference.invitationTtlDays, ttlBounds.min, ttlBounds.max)) return null
  if (!isTimestamp(preference.hotelAutomationActivatedAt)) return null
  if (preference.restaurantInvitesEnabled !== false) return null
  if (!isInt(preference.restaurantDelayHours, REVIEW_SETTINGS_BOUNDS.restaurantDelayHours.min, REVIEW_SETTINGS_BOUNDS.restaurantDelayHours.max)) {
    return null
  }
  if (
    !isInt(
      preference.restaurantCooldownDays,
      REVIEW_SETTINGS_BOUNDS.restaurantCooldownDays.min,
      REVIEW_SETTINGS_BOUNDS.restaurantCooldownDays.max,
    )
  ) {
    return null
  }
  if (!isNullableBoolean(environment.hotelInvitesCeiling)) return null
  if (typeof environment.deliveryEnabled !== 'boolean') return null
  if (typeof environment.choiceEnabled !== 'boolean') return null
  if (typeof environment.choiceSyncEnabled !== 'boolean') return null
  if (typeof environment.workerEnabled !== 'boolean') return null
  if (typeof effective.hotelScheduling !== 'boolean') return null
  if (typeof effective.hotelDelivery !== 'boolean') return null
  if (effective.restaurantScheduling !== false || effective.restaurantDelivery !== false) return null
  if (typeof effective.delivery !== 'boolean') return null
  if (typeof effective.choiceSync !== 'boolean') return null
  if (typeof effective.worker !== 'boolean') return null
  if (typeof effective.inProcessWorker !== 'boolean') return null
  if (effective.externalScheduler !== 'unknown') return null
  if (typeof effective.encryptionKeyReady !== 'boolean') return null
  if (typeof effective.blockedByHotelCeiling !== 'boolean') return null
  if (typeof effective.blockedByDeliverySwitch !== 'boolean') return null
  if (provider.email !== 'configured' && provider.email !== 'not_configured') return null
  if (provider.encryptionKey !== 'configured' && provider.encryptionKey !== 'not_configured') return null
  if (provider.viber !== 'unavailable') return null
  if (typeof body.workerIntervalSeconds !== 'number' || !Number.isFinite(body.workerIntervalSeconds)) return null

  return {
    contract: 'owner',
    preference: {
      persisted: preference.persisted,
      hotelInvitesEnabled: preference.hotelInvitesEnabled,
      hotelDelayHours: preference.hotelDelayHours,
      invitationTtlDays: preference.invitationTtlDays,
      hotelAutomationActivatedAt: preference.hotelAutomationActivatedAt,
      restaurantInvitesEnabled: false,
      restaurantDelayHours: preference.restaurantDelayHours,
      restaurantCooldownDays: preference.restaurantCooldownDays,
    },
    environment: {
      hotelInvitesCeiling: environment.hotelInvitesCeiling,
      deliveryEnabled: environment.deliveryEnabled,
      choiceEnabled: environment.choiceEnabled,
      choiceSyncEnabled: environment.choiceSyncEnabled,
      workerEnabled: environment.workerEnabled,
    },
    effective: {
      hotelScheduling: effective.hotelScheduling,
      hotelDelivery: effective.hotelDelivery,
      restaurantScheduling: false,
      restaurantDelivery: false,
      delivery: effective.delivery,
      choiceSync: effective.choiceSync,
      worker: effective.worker,
      inProcessWorker: effective.inProcessWorker,
      externalScheduler: 'unknown',
      encryptionKeyReady: effective.encryptionKeyReady,
      blockedByHotelCeiling: effective.blockedByHotelCeiling,
      blockedByDeliverySwitch: effective.blockedByDeliverySwitch,
    },
    provider: {
      email: provider.email,
      encryptionKey: provider.encryptionKey,
      viber: 'unavailable',
    },
    workerIntervalSeconds: body.workerIntervalSeconds,
  }
}

function parseLegacy(body: unknown): LegacyReviewSettings | null {
  if (!isRecord(body)) return null
  const preference = body.preference
  if (!isRecord(preference)) return null
  if ('persisted' in preference || 'hotelAutomationActivatedAt' in preference) return null
  if (typeof preference.hotelInvitesEnabled !== 'boolean') return null
  if (typeof preference.hotelDelayHours !== 'number' || !Number.isFinite(preference.hotelDelayHours)) return null
  if (typeof preference.invitationTtlDays !== 'number' || !Number.isFinite(preference.invitationTtlDays)) return null
  if (typeof preference.restaurantInvitesEnabled !== 'boolean') return null
  const environment = isRecord(body.environment) ? body.environment : null
  const deliveryEnabled = environment && typeof environment.deliveryEnabled === 'boolean' ? environment.deliveryEnabled : null
  const activated = body.automationActivatedAt
  if (activated !== undefined && activated !== null && typeof activated !== 'string') return null
  return {
    contract: 'legacy',
    hotelInvitesEnabled: preference.hotelInvitesEnabled,
    hotelDelayHours: preference.hotelDelayHours,
    invitationTtlDays: preference.invitationTtlDays,
    restaurantInvitesEnabled: preference.restaurantInvitesEnabled,
    deliveryEnabled,
    automationActivatedAt: typeof activated === 'string' ? activated : null,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isInt(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
}

function isTimestamp(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

function isNullableBoolean(value: unknown): value is boolean | null {
  return value === null || typeof value === 'boolean'
}
