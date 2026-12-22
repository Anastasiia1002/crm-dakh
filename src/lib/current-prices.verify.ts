/**
 * Read-only current prices calendar. Run: npx --yes tsx src/lib/current-prices.verify.ts
 */
import { readFileSync } from 'node:fs'
import {
  CURRENT_PRICE_LABEL,
  CURRENT_PRICES_MAX_NIGHTS,
  NIGHT_PRICE_LOCK_COPY,
  currentPriceAmount,
  nightPriceCanEdit,
  nightPriceDraft,
  nightPriceLockCopy,
} from './current-prices.js'
import { formatInclusiveDateRange } from './format.js'

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message)
}

assert(
  currentPriceAmount({ date: '2026-12-04', amount: '3505.00', missing: false, source: 'commercial' }) === '3505.00',
  'effective amount is shown',
)
assert(
  currentPriceAmount({ date: '2026-12-04', amount: null, missing: true, source: 'missing' }) === null,
  'uncovered nights are empty',
)
assert(CURRENT_PRICE_LABEL.missing === 'Ціну не задано', 'unset copy')
assert(nightPriceDraft({ date: '2026-12-04', amount: null, missing: true, source: 'missing' }) === '', 'missing price stays empty')
assert(nightPriceDraft({ date: '2026-12-04', amount: '3505.00', missing: false, source: 'commercial' }) === '3505.00', 'draft uses the effective amount')
assert(nightPriceDraft({ date: '2026-12-04', amount: '0.00', missing: true, source: 'missing' }) === '', 'a missing flag does not prefill zero')
assert(
  nightPriceCanEdit({ date: '2026-12-04', amount: '1.00', missing: false, source: 'commercial', locked: false }, true),
  'an unlocked night is editable for a writer',
)
assert(
  !nightPriceCanEdit({ date: '2026-12-04', amount: '1.00', missing: false, source: 'commercial', locked: true, lockReason: 'occupied' }, true),
  'occupied nights are not editable',
)
assert(
  !nightPriceCanEdit({ date: '2026-12-04', amount: '1.00', missing: false, source: 'commercial' }, true),
  'cells without a server lock flag stay closed',
)
assert(nightPriceLockCopy({ date: '2026-12-04', amount: '1.00', missing: false, source: 'commercial', lockReason: 'occupied' }) === NIGHT_PRICE_LOCK_COPY.occupied, 'occupied explanation')
assert(nightPriceLockCopy({ date: '2026-10-01', amount: '1.00', missing: false, source: 'commercial', lockReason: 'past' }) === NIGHT_PRICE_LOCK_COPY.past, 'past explanation')
assert(CURRENT_PRICES_MAX_NIGHTS === 62, 'calendar stays within the server night cap')

const calendar = readFileSync(new URL('../pages/rates/CurrentPricesCalendar.tsx', import.meta.url), 'utf8')
const page = readFileSync(new URL('../pages/rates/RatesPage.tsx', import.meta.url), 'utf8')
const hooks = readFileSync(new URL('../hooks/useHotel.ts', import.meta.url), 'utf8')
assert(!calendar.includes('Тестова ціна'), 'calendar does not label test prices')
assert(!calendar.includes('Збережено на потім'), 'calendar does not keep unpublished badges')
assert(!calendar.includes('type="date"'), 'calendar uses the shared date picker')
assert(calendar.includes('allowPast'), 'read-only calendar keeps past nights selectable')
assert(calendar.includes('Ціну не задано') || calendar.includes('CURRENT_PRICE_LABEL.missing'), 'unset cells keep staff copy')
assert(page.includes('CurrentPricesCalendar') && page.includes('PriceWorkspace'), 'Ціни defaults to the calendar and keeps the editor')
assert(page.includes('onSaved') && !page.includes('initialRoomIds'), 'successful apply returns to the calendar without restoring the editor')
assert(!calendar.includes('end || lastNight'), 'first click does not keep the previous last night')
assert(calendar.includes('visibleRange'), 'calendar query stays on the last complete range while picking')
assert(calendar.includes('UnitNightPriceDialog'), 'a cell opens the one-night dialog')
assert(calendar.includes('nightPriceCanEdit'), 'editability comes from the server lock flag')
assert(calendar.includes('Ціна за ніч') || readFileSync(new URL('../pages/rates/UnitNightPriceDialog.tsx', import.meta.url), 'utf8').includes('Ціна за ніч, ₴'), 'dialog edits only the nightly price')
const dialog = readFileSync(new URL('../pages/rates/UnitNightPriceDialog.tsx', import.meta.url), 'utf8')
assert(dialog.includes('Скасувати') && dialog.includes('Зберегти'), 'dialog actions')
assert(dialog.includes('nightPriceDraft'), 'dialog prefills the effective price')
assert(dialog.includes('PRICE_NIGHT_OCCUPIED'), 'an occupied write refreshes the cell')
assert(dialog.includes("'/api/admin/rates/prices/nights'") || readFileSync(new URL('../api/rates.ts', import.meta.url), 'utf8').includes('/api/admin/rates/prices/nights'), 'save uses the unit-night endpoint')
assert(hooks.includes("queryKey: ['admin-current-prices'"), 'calendar query is read-only')
assert(hooks.includes("'admin-current-prices'"), 'apply refreshes the calendar after a write elsewhere')

const picker = readFileSync(new URL('../components/dates/DateRangePicker.tsx', import.meta.url), 'utf8')
const workspace = readFileSync(new URL('../pages/rates/PriceWorkspace.tsx', import.meta.url), 'utf8')
assert(picker.includes('formatInclusiveDateRange'), 'range field shows one formatted period')
assert(!picker.includes('>З<') && !picker.includes('>По<'), 'range picker no longer splits З and По')
assert(picker.includes('inRange'), 'selected nights stay highlighted')
assert(picker.includes('nextInclusiveRange'), 'picker completes the range on the second click')
assert(picker.includes('triggerRef'), 'Escape returns focus to the period trigger')
assert(picker.includes('keyboardDayFromTarget'), 'keyboard selection follows the focused day')
assert(picker.includes('flushSync'), 'open focuses a day before the next click')
assert(!picker.includes('requestAnimationFrame'), 'picker focus is not delayed past the next click')
assert(picker.includes('createPortal'), 'price calendar opens outside the toolbar')
assert(cssHasPickerLayout(), 'shared calendar layout is independent of the trigger')

function cssHasPickerLayout() {
  const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8')
  return css.includes('min-width: 20rem') && css.includes('minmax(2.75rem, 1fr)')
}
assert(calendar.includes('label="Період"'), 'current prices period uses the shared field label')
assert(workspace.includes('label="Період"'), 'editor period uses the shared field label')
assert(!workspace.includes('type="date"'), 'editor does not use native date inputs')
assert(workspace.includes('allowPast={false}'), 'editor blocks past nights')
assert(workspace.includes('onSaved'), 'successful apply closes through the parent')
assert(workspace.includes('emptyPriceWorkspaceForm'), 'a new editor operation starts from an empty form')
assert(workspace.includes('Оберіть період'), 'empty editor asks the administrator to choose a period')
assert(!workspace.includes('Тестова ціна') && !workspace.includes('Збережено на потім') && !workspace.includes('Не опубліковано'), 'daily editor has no unpublished labels')
assert(formatInclusiveDateRange('2026-11-18', '2026-11-30') === '18–30 листопада 2026', 'same-month period copy')
assert(formatInclusiveDateRange('2026-11-18', '2026-12-05') === '18 листопада – 5 грудня 2026', 'cross-month period copy')
assert(formatInclusiveDateRange('2026-12-30', '2027-01-02') === '30 грудня 2026 – 2 січня 2027', 'cross-year period copy')

console.log('PASS: current prices calendar shows effective amounts')
