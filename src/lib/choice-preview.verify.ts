import assert from 'node:assert/strict'
import { parseChoiceIncrementalPreview, previewCanApply } from './choice-preview.ts'

const complete = parseChoiceIncrementalPreview({
  readOnly: true,
  mode: 'incremental',
  complete: true,
  partial: false,
  plannedAt: '2026-12-30T10:00:00.000Z',
  expiresAt: '2026-12-30T10:10:00.000Z',
  planDigest: 'a'.repeat(64),
  continuation: null,
  customers: { newGuests: 1, guestUpdates: 0, unchangedGuests: 4, identityConflicts: 1, complete: true },
  feedback: { newReviews: 2, alreadyImported: 19, complete: true },
})
assert.equal(complete?.customers.newGuests, 1)
assert.equal(previewCanApply(complete, Date.parse('2026-12-30T10:05:00.000Z')), true)
assert.equal(previewCanApply(complete, Date.parse('2026-12-30T10:11:00.000Z')), false)

const partial = parseChoiceIncrementalPreview({
  readOnly: true,
  mode: 'incremental',
  complete: false,
  partial: true,
  plannedAt: '2026-12-30T10:00:00.000Z',
  expiresAt: '2026-12-30T10:10:00.000Z',
  planDigest: null,
  continuation: { customerOffset: 100, feedbackOffset: 0 },
  customers: { newGuests: 1, guestUpdates: 0, unchangedGuests: 4, identityConflicts: 1, complete: false },
  feedback: { newReviews: 0, alreadyImported: 0, complete: false },
})
assert.equal(partial?.partial, true)
assert.equal(previewCanApply(partial), false)
assert.equal(parseChoiceIncrementalPreview({ readOnly: true, mode: 'legacy' }), null)

console.log('choice preview verified')
