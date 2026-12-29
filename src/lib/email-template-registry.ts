/** Supported CRM email template identifiers. The live list still comes from the API. */
export const EMAIL_TEMPLATE_KEYS = [
  'booking.otp',
  'booking.confirmation',
  'booking.confirmation_recovery',
  'review.hotel_invite',
  'review.restaurant_invite',
  'staff.invite',
  'staff.password_reset',
  'contact.inbox',
] as const

export type EmailTemplateKey = (typeof EMAIL_TEMPLATE_KEYS)[number]

export const STAFF_PASSWORD_RESET_TEMPLATE_KEY = 'staff.password_reset'

export const STAFF_PASSWORD_RESET_TEMPLATE = {
  key: STAFF_PASSWORD_RESET_TEMPLATE_KEY,
  audience: 'staff' as const,
  titleUk: 'Відновлення пароля співробітника',
  descriptionUk: 'Лист для відновлення пароля CRM. Адресу скидання і термін дії формує система.',
  ctaApplicable: true,
  layout: 'security' as const,
  variables: [
    { key: 'employee.firstName', labelUk: 'Ім’я співробітника', required: true },
    { key: 'reset.ttlMinutes', labelUk: 'Термін дії посилання в хвилинах', required: true },
    { key: 'hotel.name', labelUk: 'Назва готелю', required: false },
    { key: 'hotel.phone', labelUk: 'Телефон готелю', required: false },
    { key: 'hotel.email', labelUk: 'Електронна пошта готелю', required: false },
  ],
  defaults: {
    uk: {
      subject: 'Відновлення пароля DAKH CRM',
      heading: 'Відновлення пароля',
      body: [
        'Вітаємо, {{employee.firstName}}.',
        'Ми отримали запит на відновлення пароля DAKH CRM.',
        'Створіть новий пароль за посиланням нижче. Воно дійсне {{reset.ttlMinutes}} хв.',
      ].join('\n'),
      ctaLabel: 'Створити новий пароль',
      signature: 'Якщо ви не запитували відновлення пароля, проігноруйте цей лист.',
    },
    en: {
      subject: 'Reset your DAKH CRM password',
      heading: 'Password recovery',
      body: [
        'Hello, {{employee.firstName}}.',
        'We received a request to reset your DAKH CRM password.',
        'Create a new password with the link below. It is valid for {{reset.ttlMinutes}} minutes.',
      ].join('\n'),
      ctaLabel: 'Create a new password',
      signature: 'If you did not request a password reset, you can ignore this email.',
    },
  },
}

export function isSupportedEmailTemplateKey(key: string): key is EmailTemplateKey {
  return (EMAIL_TEMPLATE_KEYS as readonly string[]).includes(key)
}

/** Group labels for the settings selector. Keys stay the backend identifiers. */
export const EMAIL_TEMPLATE_GROUPS = [
  {
    id: 'guest',
    labelUk: 'Для гостей',
    keys: [
      'booking.otp',
      'booking.confirmation',
      'booking.confirmation_recovery',
      'review.hotel_invite',
      'review.restaurant_invite',
    ],
  },
  {
    id: 'staff',
    labelUk: 'Для співробітників',
    keys: ['staff.invite', 'staff.password_reset'],
  },
  {
    id: 'service',
    labelUk: 'Службові повідомлення',
    keys: ['contact.inbox'],
  },
] as const
