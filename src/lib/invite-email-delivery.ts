import type { AdminInvitationCreateResult, AdminInvitationEmailDelivery } from '@/types'
import { ApiError } from '@/lib/api-error'

export function invitationAcceptedMessage(result: AdminInvitationCreateResult, resent: boolean) {
  const created = resent ? 'Запрошення оновлено' : 'Запрошення створено'
  const delivery = result.emailDelivery
  if (!delivery) {
    return `${created}. Стан доставки листа невідомий. Це не підтвердження отримання.`
  }
  if (delivery.status === 'accepted') {
    return `${created}. Поштовий сервіс прийняв лист${messageIdSuffix(delivery)}. Це ще не підтвердження отримання.`
  }
  if (delivery.status === 'unknown') {
    return `${created}. Результат надсилання листа невідомий. Перевірте запрошення перед повторною відправкою.`
  }
  if (delivery.status === 'disabled') {
    return `${created}. Надсилання листів вимкнено. Запрошення лишається активним.`
  }
  return `${created}. Лист не прийнято поштовим сервісом. Запрошення лишається активним.`
}

export function invitationEmailFailureMessage(error: unknown) {
  if (!(error instanceof ApiError) || error.status !== 503 || error.code !== 'EMAIL_UNAVAILABLE') {
    return null
  }
  const outcome = error.emailFailure?.outcome
  if (outcome === 'unknown') {
    return 'Запрошення створено, але результат надсилання листа невідомий. Не надсилайте повторно, доки не перевірите стан.'
  }
  if (outcome === 'disabled') {
    return 'Запрошення створено, але надсилання листів вимкнено. Запрошення лишається активним.'
  }
  return 'Запрошення створено, але лист не прийнято поштовим сервісом. Запрошення лишається активним.'
}

function messageIdSuffix(delivery: AdminInvitationEmailDelivery) {
  return delivery.messageId ? ` (${delivery.messageId})` : ''
}
