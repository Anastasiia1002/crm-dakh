/**
 * Pricing editor lifecycle. Run: npx --yes tsx src/lib/price-workspace-form.verify.ts
 */
import { readFileSync } from 'node:fs'
import {
  bulkSelectableAccommodationIds,
  emptyPriceWorkspaceForm,
  isBulkSelectableAccommodation,
  isTestAccommodationUnit,
  PRICE_WORKSPACE_PERIOD_PLACEHOLDER,
  PRICE_WORKSPACE_UNITS_PLACEHOLDER,
} from './price-workspace-form.js'

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message)
}

const empty = emptyPriceWorkspaceForm()
assert(empty.preset === '', 'new form has no period preset')
assert(empty.roomIds.length === 0, 'new form has no selected units')
assert(empty.firstNight === '' && empty.lastNight === '', 'new form has no custom dates')
assert(empty.price === '', 'new form has no price')
assert(empty.weekdayPrices.every((value) => value === ''), 'weekday prices start empty')
assert(empty.unitQuery === '', 'search starts empty')
assert(empty.formError === null && empty.preview === null, 'validation and preview start empty')
assert(PRICE_WORKSPACE_PERIOD_PLACEHOLDER === 'Оберіть період', 'period placeholder')
assert(PRICE_WORKSPACE_UNITS_PLACEHOLDER === 'Оберіть номери та будиночки', 'units placeholder')

assert(isTestAccommodationUnit({ name: 'QA номер', number: 'T1' }), 'QA name is a test unit')
assert(isTestAccommodationUnit({ name: null, number: 'test-cottage' }), 'test number is a test unit')
assert(!isTestAccommodationUnit({ name: 'Кімната Буковина', number: '14/1' }), 'commercial unit is not a test unit')
assert(!isBulkSelectableAccommodation({ id: 'off', name: 'Номер', number: '1', roomTypeId: 't', active: false }), 'disabled units stay out of bulk select')
assert(
  !isBulkSelectableAccommodation({ id: 'qa', name: 'Staging QA', number: 'QA-1', roomTypeId: 't', active: true }),
  'test units stay out of bulk select',
)
assert(
  bulkSelectableAccommodationIds(
    [
      { id: 'a', name: 'Буковина', number: '1', roomTypeId: 'room', active: true },
      { id: 'b', name: 'Вимкнений', number: '2', roomTypeId: 'room', active: false },
      { id: 'c', name: 'Test room', number: '3', roomTypeId: 'room', active: true },
    ],
    () => 'Номер',
  ).join(',') === 'a',
  'bulk select keeps only active commercial units',
)

const workspace = readFileSync(new URL('../pages/rates/PriceWorkspace.tsx', import.meta.url), 'utf8')
const page = readFileSync(new URL('../pages/rates/RatesPage.tsx', import.meta.url), 'utf8')
const picker = readFileSync(new URL('../components/rates/UnitMultiSelect.tsx', import.meta.url), 'utf8')
assert(workspace.includes('emptyPriceWorkspaceForm'), 'workspace resets from the empty helper')
assert(workspace.includes('resetForm()'), 'successful save clears the form')
assert(workspace.includes('PRICE_WORKSPACE_PERIOD_PLACEHOLDER'), 'period placeholder is shown')
assert(workspace.includes('PRICE_WORKSPACE_UNITS_PLACEHOLDER'), 'units placeholder is shown')
assert(!workspace.includes('initialFirstNight') && !workspace.includes('initialRoomIds'), 'workspace does not accept restored values')
assert(!workspace.includes('localStorage') && !workspace.includes('sessionStorage'), 'workspace does not persist form state')
assert(workspace.includes('applyMutation.isPending'), 'save stays locked while the request is in flight')
assert(workspace.includes('useBlocker(dirty && !saving)'), 'leaving a dirty pricing editor is blocked')
assert(workspace.includes('beforeunload'), 'refreshing a dirty pricing editor is warned')
assert(workspace.includes('їхні збережені суми не зміняться') || workspace.includes('збережені суми'), 'booking totals stay unchanged')
assert(!page.includes('initialRoomIds') && !page.includes('highlightedRoomIds'), 'reopening does not restore units or highlights')
assert(page.includes('key={editorEpoch}'), 'each open remounts a clean editor')
assert(picker.includes('Обрати всі активні'), 'bulk select is explicit')
assert(picker.includes('bulkSelectableAccommodationIds'), 'bulk select uses the active commercial helper')
assert(picker.includes('Оберіть номери та будиночки') || picker.includes('PRICE_WORKSPACE_UNITS_PLACEHOLDER'), 'units placeholder')

console.log('PASS: pricing editor opens empty and bulk select skips disabled and test units')
