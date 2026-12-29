/**
 * Invitation delivery copy must not claim inbox receipt.
 * Run: npx --yes tsx src/lib/invite-email-delivery.verify.ts
 */
import { ApiError } from './api-error'
import { invitationAcceptedMessage, invitationEmailFailureMessage } from './invite-email-delivery'

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message)
}

const accepted = invitationAcceptedMessage(
  {
    id: 'inv-1',
    email: 'staff@dakh.example',
    firstName: 'Марко',
    lastName: 'Коваль',
    role: 'manager',
    status: 'pending',
    expiresAt: '2026-12-31T00:00:00.000Z',
    acceptedAt: null,
    createdAt: '2026-12-29T00:00:00.000Z',
    emailDelivery: { status: 'accepted', provider: 'brevo', messageId: '<msg-1>' },
  },
  false,
)
assert(accepted.includes('Запрошення створено'), 'create copy names invitation lifecycle')
assert(accepted.includes('прийняв лист'), 'accepted copy names provider acceptance')
assert(!accepted.includes('<msg-1>'), 'accepted copy keeps provider message id out of staff toast')
assert(accepted.includes('не підтвердження отримання'), 'accepted copy does not claim inbox delivery')
assert(!accepted.includes('надіслано'), 'accepted copy avoids sent wording')

const unknown = invitationAcceptedMessage(
  {
    id: 'inv-1',
    email: 'staff@dakh.example',
    firstName: 'Марко',
    lastName: 'Коваль',
    role: 'manager',
    status: 'pending',
    expiresAt: '2026-12-31T00:00:00.000Z',
    acceptedAt: null,
    createdAt: '2026-12-29T00:00:00.000Z',
  },
  true,
)
assert(unknown.includes('Запрошення оновлено'), 'missing delivery still reports invitation update')
assert(unknown.includes('невідомий'), 'missing delivery stays unknown')

const failed = invitationEmailFailureMessage(
  new ApiError('Сервіс електронної пошти недоступний', 503, 'EMAIL_UNAVAILABLE', undefined, undefined, {
    outcome: 'failed',
    invitationId: 'inv-1',
    invitationStatus: 'pending',
    provider: 'brevo',
  }),
)
assert(Boolean(failed?.includes('Запрошення створено')), 'failed send keeps invitation lifecycle')
assert(Boolean(failed?.includes('не прийнято')), 'failed send names provider rejection')

const ambiguous = invitationEmailFailureMessage(
  new ApiError('Сервіс електронної пошти недоступний', 503, 'EMAIL_UNAVAILABLE', undefined, undefined, {
    outcome: 'unknown',
  }),
)
assert(Boolean(ambiguous?.includes('невідомий')), 'unknown outcome is distinct')
assert(Boolean(ambiguous?.includes('Не надсилайте повторно')), 'unknown outcome warns against automatic resend')

console.log('All invitation email delivery checks passed.')
