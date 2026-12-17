import assert from 'node:assert/strict'
import { guestSourceSummary, identityCanCreate, identityQueuePath, identityReasonLabel, parseChoiceIdentityPage } from './choice-identities.ts'

assert.equal(identityReasonLabel('EMAIL_PHONE_CONFLICT'), 'Email і телефон належать різним клієнтам')
assert.equal(identityReasonLabel('PHONE_NAME_MISMATCH'), 'Ім’я не збігається з телефоном')
assert.equal(identityReasonLabel(null), 'Потрібна перевірка')
assert.equal(guestSourceSummary([]), 'Джерело невідоме')
assert.equal(guestSourceSummary(['CHOICE', 'CSV']), 'ChoiceQR, Імпорт CSV')
assert.equal(identityCanCreate({ status: 'UNRESOLVED' }), true)
assert.equal(identityCanCreate({ status: 'CONFLICT' }), false)
assert.equal(identityQueuePath({ status: 'CONFLICT', page: 1, pageSize: 20 }), '/api/admin/reviews/external-identities?page=1&pageSize=20&queue=review&status=CONFLICT')

const page = parseChoiceIdentityPage({
  items: [
    {
      id: 'id-1',
      externalCustomerId: 'choice-1',
      provider: 'CHOICE',
      status: 'UNRESOLVED',
      reason: 'UNSAFE_NAME',
      displayName: 'Олена',
      email: 'olena@example.com',
      phone: null,
      guest: null,
    },
  ],
  pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
})
assert.equal(page.items[0]?.displayName, 'Олена')
assert.equal(page.total, 1)

console.log('choice-identities.verify ok')
