import { ApiError } from '@/lib/api-error'
import { errorMessage } from '@/lib/errors'
import { invitationEmailFailureMessage } from '@/lib/invite-email-delivery'

export function userErrorMessage(error: unknown) {
  if (!(error instanceof ApiError)) return errorMessage(error)
  if (error.status === 403) {
    if (error.code === 'SELF_DEACTIVATION') return 'Не можна деактивувати власний обліковий запис'
    return error.message || 'Недостатньо прав для цієї дії'
  }
  if (error.status === 404) {
    if (error.code === 'INVITE_INVALID') return 'Запрошення недійсне або вже використане'
    return error.message || 'Користувача не знайдено'
  }
  if (error.status === 410 && error.code === 'INVITE_EXPIRED') {
    return 'Термін дії запрошення минув. Надішліть нове запрошення.'
  }
  if (error.status === 503 && error.code === 'EMAIL_UNAVAILABLE') {
    return invitationEmailFailureMessage(error) ?? 'Запрошення створено, але лист не прийнято поштовим сервісом. Запрошення лишається активним.'
  }
  if (error.status === 409) {
    if (error.code === 'EMAIL_ALREADY_EXISTS') return 'Користувач з такою поштою вже існує'
    if (error.code === 'LAST_SUPER_ADMIN') {
      return 'У системі має залишитися хоча б один активний суперадміністратор'
    }
    return error.message
  }
  if (error.details?.length) return error.details.join('. ')
  return error.message || 'Не вдалося виконати дію'
}

export function applyUserFieldErrors(
  error: unknown,
  setField: (field: string, message: string) => void,
) {
  if (!(error instanceof ApiError) || !error.details?.length) return
  for (const detail of error.details) {
    const separator = detail.indexOf(':')
    if (separator > 0) setField(detail.slice(0, separator).trim(), detail.slice(separator + 1).trim() || detail)
  }
}
