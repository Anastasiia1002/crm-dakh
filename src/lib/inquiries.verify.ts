/**
 * Instagram inquiries stay out of booking analytics.
 * Run: npx --yes tsx src/lib/inquiries.verify.ts
 */
import { readFileSync } from 'node:fs'
import { availabilityNote, parseInquiry, parseInquiryPage } from './inquiries'
import { inquirySourceLabel, inquiryStatusLabel } from './labels'

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message)
}

const inquiry = {
  id: '11111111-1111-4111-8111-111111111111',
  status: 'OPEN',
  source: 'INSTAGRAM',
  externalId: 'ig-submission-1',
  unitId: '22222222-2222-4222-8222-222222222222',
  unitName: 'Кімната 2',
  checkin: '2027-01-10',
  checkout: '2027-01-12',
  adults: 2,
  children: 0,
  guest: { name: 'Олена', phone: '+380671110000', email: null },
  comment: 'тиша',
  requestedUnitAvailable: false,
  bookingCreated: false,
  createdAt: '2027-01-01T00:00:00Z',
}

const page = parseInquiryPage({
  items: [inquiry],
  pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
})
assert(page.items[0]?.bookingCreated === false, 'an inquiry is not a booking')
assert(page.items[0]?.bookingId === null, 'an inquiry has no reservation until staff create one')
const linked = parseInquiry({
  ...inquiry,
  bookingCreated: true,
  bookingId: '33333333-3333-4333-8333-333333333333',
})
assert(linked.bookingCreated === true && linked.bookingId?.endsWith('333333333333'), 'staff reservation stays linked')
assert(page.items[0]?.status === 'OPEN', 'inquiry status stays OPEN')
assert(inquirySourceLabel.INSTAGRAM === 'Instagram', 'Instagram label')
assert(inquiryStatusLabel.OPEN === 'Відкритий', 'open label')
assert(availabilityNote(false) === 'На момент запиту номер був зайнятий', 'occupied request stays an inquiry')
console.log('PASS: instagram inquiry is not a confirmed booking')

let rejected = false
try {
  parseInquiry({ ...inquiry, status: 'CONFIRMED', bookingCreated: true })
} catch {
  rejected = true
}
assert(rejected, 'a confirmed booking payload is not an inquiry')
console.log('PASS: confirmed booking payload rejected')

const analytics = readFileSync(new URL('./../api/admin-analytics.ts', import.meta.url), 'utf8')
const bookingsPage = readFileSync(new URL('./../pages/bookings/BookingsPage.tsx', import.meta.url), 'utf8')
assert(!analytics.includes('inquiries'), 'analytics does not read inquiries')
assert(!bookingsPage.includes('INSTAGRAM'), 'booking list does not label inquiries as bookings')
const inquiriesPage = readFileSync(new URL('./../pages/inquiries/InquiriesPage.tsx', import.meta.url), 'utf8')
const inquiryDetail = readFileSync(new URL('./../pages/inquiries/InquiryDetailPage.tsx', import.meta.url), 'utf8')
assert(inquiriesPage.includes('MobileList'), 'inquiries stay usable on a phone')
assert(inquiriesPage.includes("'Не обрано'"), 'an inquiry without a room stays visible')
assert(inquiryDetail.includes('disabled={!unitId || reserve.isPending}'), 'reservation stays blocked without a room')
assert(inquiryDetail.includes('Це запит, не бронювання'), 'the detail page does not present an inquiry as a booking')
assert(inquiryDetail.includes('Вибір номера в запиті не блокує шахматку'), 'selecting a unit does not hold inventory')
assert(inquiryDetail.includes('inquiryFieldLabel'), 'history labels stay in staff language')
assert(inquiryDetail.includes('Діти не займають дорослу місткість номера'), 'children stay outside adult capacity')
assert(inquiryDetail.includes('categoryNameById.get(roomTypeId)'), 'category filter shows catalog names')
assert(inquiryDetail.includes('/admin/bookings/${inquiry.bookingId}'), 'converted inquiries still open the booking')
const bookingDetail = readFileSync(new URL('./../pages/bookings/BookingDetailPage.tsx', import.meta.url), 'utf8')
assert(bookingDetail.includes('Відкрити початковий запит Instagram'), 'booking detail returns staff to the original inquiry')
assert(!inquiryDetail.includes("'Інша категорія'"), 'category filter does not hide catalog names')
console.log('PASS: inquiries stay out of booking analytics')
