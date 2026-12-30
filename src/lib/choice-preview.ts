export type ChoicePreviewCounts = {
  newGuests: number
  guestUpdates: number
  unchangedGuests: number
  newReviews: number
  alreadyImported: number
  identityConflicts: number
}

export type ChoiceIncrementalPreview = {
  readOnly: true
  mode: 'incremental'
  complete: boolean
  partial: boolean
  plannedAt: string
  expiresAt: string
  planDigest: string | null
  continuation: { customerOffset: number | null; feedbackOffset: number | null } | null
  customers: ChoicePreviewCounts & { complete: boolean }
  feedback: { newReviews: number; alreadyImported: number; complete: boolean }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

export function parseChoiceIncrementalPreview(body: unknown): ChoiceIncrementalPreview | null {
  if (!isRecord(body) || body.readOnly !== true || body.mode !== 'incremental') return null
  if (typeof body.complete !== 'boolean' || typeof body.partial !== 'boolean') return null
  if (typeof body.plannedAt !== 'string' || typeof body.expiresAt !== 'string') return null
  if (!(body.planDigest === null || (typeof body.planDigest === 'string' && /^[a-f0-9]{64}$/.test(body.planDigest)))) return null
  if (!isRecord(body.customers) || !isRecord(body.feedback)) return null
  if (!isInt(body.customers.newGuests) || !isInt(body.customers.guestUpdates) || !isInt(body.customers.unchangedGuests)) return null
  if (!isInt(body.customers.identityConflicts) || typeof body.customers.complete !== 'boolean') return null
  if (!isInt(body.feedback.newReviews) || !isInt(body.feedback.alreadyImported) || typeof body.feedback.complete !== 'boolean') return null
  let continuation: ChoiceIncrementalPreview['continuation'] = null
  if (body.continuation !== null) {
    if (!isRecord(body.continuation)) return null
    const customerOffset = body.continuation.customerOffset
    const feedbackOffset = body.continuation.feedbackOffset
    if (!(customerOffset === null || isInt(customerOffset)) || !(feedbackOffset === null || isInt(feedbackOffset))) return null
    continuation = { customerOffset, feedbackOffset }
  }
  if (body.complete && (body.partial || !body.planDigest || continuation)) return null
  if (!body.complete && body.planDigest) return null
  return {
    readOnly: true,
    mode: 'incremental',
    complete: body.complete,
    partial: body.partial,
    plannedAt: body.plannedAt,
    expiresAt: body.expiresAt,
    planDigest: body.planDigest,
    continuation,
    customers: {
      newGuests: body.customers.newGuests,
      guestUpdates: body.customers.guestUpdates,
      unchangedGuests: body.customers.unchangedGuests,
      newReviews: 0,
      alreadyImported: 0,
      identityConflicts: body.customers.identityConflicts,
      complete: body.customers.complete,
    },
    feedback: {
      newReviews: body.feedback.newReviews,
      alreadyImported: body.feedback.alreadyImported,
      complete: body.feedback.complete,
    },
  }
}

export function previewCanApply(preview: ChoiceIncrementalPreview | null, now = Date.now()): boolean {
  if (!preview?.complete || preview.partial || !preview.planDigest) return false
  const expires = Date.parse(preview.expiresAt)
  return Number.isFinite(expires) && now <= expires
}
