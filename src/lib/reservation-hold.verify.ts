import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { temporaryReservationExpired, temporaryReservationNote } from './reservation-hold'

const now = Date.parse('2026-12-14T12:00:00.000Z')
const future = '2026-12-14T13:00:00.000Z'
const past = '2026-12-14T11:00:00.000Z'

const active = temporaryReservationNote(future, 'PENDING', now)
assert(active?.startsWith('Очікує підтвердження'), 'active hold is not described as expired')
assert(active?.includes('залишилось'), 'active hold shows remaining time')

const expiredPending = temporaryReservationNote(past, 'PENDING', now)
assert(expiredPending?.startsWith('Резерв закінчився'), 'elapsed pending hold is expired')
assert(temporaryReservationExpired(past, 'PENDING', now), 'elapsed pending hold cannot be confirmed')
assert(!temporaryReservationExpired(future, 'PENDING', now), 'future pending hold can still be confirmed')
assert(temporaryReservationNote(past, 'EXPIRED', now)?.startsWith('Резерв закінчився'), 'stored expired status')
assert(temporaryReservationNote(future, 'CONFIRMED', now) === null, 'confirmed booking is not a temporary hold')
assert(temporaryReservationNote(null, 'PENDING', now) === null, 'ordinary pending booking has no hold note')

const detail = readFileSync(new URL('../pages/bookings/BookingDetailPage.tsx', import.meta.url), 'utf8')
assert.match(detail, /holdExpired && action === 'confirm'/, 'expired hold hides confirm')
assert.match(detail, /action === 'cancel' \? 'release' : action/, 'temporary hold cancel releases the reservation')
assert.match(detail, /Прострочений резерв не підтверджується/, 'expired hold explains that confirm is unavailable')

const settings = readFileSync(new URL('../pages/settings/SettingsPage.tsx', import.meta.url), 'utf8')
assert.match(settings, /Час резервування бронювання з Instagram/, 'settings label')
assert.match(settings, /Порожнє поле вимикає створення нових резервів з Instagram/, 'empty value disables new reservations')
assert.match(settings, /Зміна тривалості не подовжує вже створені резерви/, 'duration change does not extend existing holds')
assert.match(settings, /instagramReservationMinutes == null \? ''/, 'null duration loads as an empty field')

console.log('reservation-hold checks passed')
