/**
 * Shared CRM date picker coverage. Run: npx --yes tsx src/lib/date-picker-unify.verify.ts
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message)
}

function walk(dir: string, files: string[] = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) walk(path, files)
    else if (/\.(tsx|ts)$/.test(entry)) files.push(path)
  }
  return files
}

const src = fileURLToPath(new URL('..', import.meta.url))
const sources = walk(src).map((path) => ({ path, text: readFileSync(path, 'utf8') }))
const nativeDates = sources.filter((file) => file.text.includes('type="date"') && !file.path.endsWith('.verify.ts'))
assert(nativeDates.length === 0, `native date inputs remain: ${nativeDates.map((file) => file.path).join(', ')}`)

const picker = readFileSync(new URL('../components/dates/DateRangePicker.tsx', import.meta.url), 'utf8')
const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8')
const stay = readFileSync(new URL('../components/bookings/StayCalendar.tsx', import.meta.url), 'utf8')
assert(picker.includes('CalendarDays'), 'shared picker shows a calendar icon')
assert(picker.includes('Попередній рік') && picker.includes('Наступний рік'), 'year navigation is available')
assert(picker.includes('date-range-day-today'), 'today is marked')
assert(picker.includes('aria-invalid'), 'error state is exposed')
assert(picker.includes('resetKey'), 'parent reset closes the picker')
assert(picker.includes("weekdayLabels()"), 'Monday-first labels stay shared')
assert(css.includes('date-range-day-today'), 'today uses the shared accent ring')
assert(css.includes('date-range-picker-trigger-invalid'), 'invalid trigger uses the destructive border')
assert(css.includes('--radius'), 'picker corners use the design radius token')
assert(!stay.includes('date-range-day-today'), 'booking occupancy calendar is not restyled as a date picker')

const required = [
  '../components/bookings/BookingForm.tsx',
  '../pages/bookings/BookingsPage.tsx',
  '../pages/calendar/CalendarPage.tsx',
  '../pages/rates/PriceWorkspace.tsx',
  '../pages/rates/CurrentPricesCalendar.tsx',
  '../components/accommodations/BlockDatesDialog.tsx',
  '../components/guests/GuestFilters.tsx',
  '../pages/reviews/ReviewsListPage.tsx',
  '../pages/reviews/ReviewInvitationsPage.tsx',
  '../pages/analytics/AnalyticsPage.tsx',
  '../pages/dashboard/DashboardPage.tsx',
]
for (const relative of required) {
  const text = readFileSync(new URL(relative, import.meta.url), 'utf8')
  assert(text.includes('DateRangePicker'), `${relative} uses the shared date picker`)
}

console.log('PASS: CRM date fields share one picker and native date inputs are gone')
