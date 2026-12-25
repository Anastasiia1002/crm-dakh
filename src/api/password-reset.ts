import { apiRequest } from '@/lib/api-client'
import { ApiError } from '@/lib/api-error'

export const PASSWORD_RESET_GENERIC_MESSAGE =
  'Якщо обліковий запис існує, ми надіслали лист із інструкціями.'

export const INVALID_RESET_TOKEN_MESSAGE = 'Посилання для відновлення пароля недійсне або прострочене.'

export type PasswordResetRequestResult = {
  ok: true
  message: string
}

export type PasswordResetValidateResult = {
  valid: true
  expiresAt: string
}

const noStore = { auth: false as const, retry: false as const, cache: 'no-store' as const }

export async function requestPasswordReset(email: string): Promise<PasswordResetRequestResult> {
  const result = await apiRequest<PasswordResetRequestResult>('/api/auth/password-reset/request', {
    method: 'POST',
    body: { email },
    ...noStore,
  })
  if (!result || result.ok !== true || typeof result.message !== 'string') {
    throw new ApiError('Сервер тимчасово недоступний. Спробуйте пізніше.', 0, 'INVALID_RESPONSE')
  }
  return { ok: true, message: PASSWORD_RESET_GENERIC_MESSAGE }
}

export async function validatePasswordResetToken(token: string): Promise<PasswordResetValidateResult> {
  try {
    const result = await apiRequest<PasswordResetValidateResult>('/api/auth/password-reset/validate', {
      method: 'POST',
      body: { token },
      ...noStore,
    })
    if (!result || result.valid !== true || typeof result.expiresAt !== 'string') {
      throw new ApiError(INVALID_RESET_TOKEN_MESSAGE, 400, 'INVALID_RESET_TOKEN')
    }
    return result
  } catch (error) {
    throw toResetTokenError(error)
  }
}

export async function confirmPasswordReset(token: string, password: string): Promise<{ ok: true }> {
  try {
    const result = await apiRequest<{ ok: true }>('/api/auth/password-reset/confirm', {
      method: 'POST',
      body: { token, password },
      ...noStore,
    })
    if (!result || result.ok !== true) {
      throw new ApiError('Сервер тимчасово недоступний. Спробуйте пізніше.', 0, 'INVALID_RESPONSE')
    }
    return { ok: true }
  } catch (error) {
    throw toResetTokenError(error)
  }
}

function toResetTokenError(error: unknown) {
  if (error instanceof ApiError && error.code === 'INVALID_RESET_TOKEN') {
    return new ApiError(INVALID_RESET_TOKEN_MESSAGE, 400, 'INVALID_RESET_TOKEN')
  }
  return error
}
