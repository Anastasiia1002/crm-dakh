/**
 * Admin publicOfferable rate-plan mapping. Run: npx --yes tsx src/lib/admin-rate-plans.verify.ts
 */
import { readFileSync } from 'node:fs'
import { ApiError } from './api-error.js'
import { formatMoneyAmount } from './format.js'
import {
  beginRatePlanSave,
  classifyRatePlanSaveError,
  enablingPublicOffer,
  finishRatePlanSave,
  isInternalOnlyRatePlanCode,
  nextPublicOffer,
  parseAdminRatePlan,
  parseAdminRatePlanPage,
  PUBLIC_OFFER_CONFIRM_DETAIL,
  PUBLIC_OFFER_CONFIRM_TITLE,
  RATE_PLAN_PRICE_NOTE,
  RATE_PLAN_SITE_LABEL,
  RATE_PLAN_UNCERTAIN_MESSAGE,
  ratePlanSiteState,
} from './admin-rate-plans.js'

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message)
}

const plan = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Стандартний',
  code: 'STANDARD',
  description: null,
  type: 'STANDARD',
  cancellationPolicyId: null,
  active: true,
  publicOfferable: false,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
}

const parsed = parseAdminRatePlan(plan)
assert(parsed.publicOfferable === false, 'initial publicOfferable is false from the API')
assert(parseAdminRatePlan({ ...plan, publicOfferable: true }).publicOfferable === true, 'true is kept')

const page = parseAdminRatePlanPage({
  items: [plan, { ...plan, id: '22222222-2222-4222-8222-222222222222', publicOfferable: true }],
  pagination: { page: 1, limit: 20, total: 2, totalPages: 1 },
})
assert(page.items[0]?.publicOfferable === false, 'list row 0 keeps false')
assert(page.items[1]?.publicOfferable === true, 'list row 1 keeps true')

let missing = false
try {
  parseAdminRatePlan({ ...plan, publicOfferable: undefined })
} catch (error) {
  missing = error instanceof ApiError && error.code === 'RATE_PLAN_CONTRACT'
}
assert(missing, 'a missing publicOfferable is a contract error, not a guessed false')

let guessed = false
try {
  parseAdminRatePlan({ ...plan, publicOfferable: 'yes' })
} catch (error) {
  guessed = error instanceof ApiError && error.code === 'RATE_PLAN_CONTRACT'
}
assert(guessed, 'a non-boolean publicOfferable is rejected')

assert(isInternalOnlyRatePlanCode('catalog-test-100'), 'catalog test is internal')
assert(isInternalOnlyRatePlanCode('client-test-standard'), 'client test standard is internal')
assert(isInternalOnlyRatePlanCode('STAGING-PUBLIC-E2E'), 'QA code is internal ignoring case')
assert(!isInternalOnlyRatePlanCode('STANDARD'), 'commercial codes are not internal')

const api = readFileSync(new URL('../api/rates.ts', import.meta.url), 'utf8')
const pageSource = readFileSync(new URL('../pages/rates/RatesPage.tsx', import.meta.url), 'utf8')
const workspace = readFileSync(new URL('../pages/rates/PriceWorkspace.tsx', import.meta.url), 'utf8')
const types = readFileSync(new URL('../types/index.ts', import.meta.url), 'utf8')
assert(api.includes('parseAdminRatePlanPage') && api.includes('parseAdminRatePlan'), 'admin rate reads parse the contract')
assert(api.includes('publicOfferable: input.publicOfferable'), 'create sends publicOfferable')
assert(api.includes('body.publicOfferable = input.publicOfferable'), 'update sends publicOfferable')
assert(!api.includes("listRatePlans") || !/export async function listRatePlans[\s\S]*mocks\/db/.test(api), 'listRatePlans has no mock db fallback')
assert(pageSource.includes('CurrentPricesCalendar'), 'current prices calendar is the default rates view')
assert(pageSource.includes('PriceWorkspace'), 'the price editor stays behind Змінити ціни')
assert(pageSource.includes('LengthStayDiscountsPanel'), 'Ціни hosts length-stay discounts on a dedicated tab')
assert(pageSource.includes('Знижки'), 'the discounts tab is labeled Знижки')
assert(pageSource.includes('Поточні ціни'), 'the prices tab stays labeled Поточні ціни')
assert(!pageSource.includes('DayPriceSection'), 'seasonal day-price rules stay off the Ціни tabs')
assert(!pageSource.includes('Додати тариф'), 'rate-plan management is not in the staff Ціни workflow')
assert(workspace.includes('firstNight'), 'period dialog uses inclusive first night')
assert(workspace.includes('lastNight'), 'price period end is an inclusive last night')
assert(workspace.includes('DateRangePicker'), 'price period uses the shared range picker')
assert(workspace.includes('onSaved'), 'successful apply returns to the calendar')
assert(pageSource.includes('onSaved'), 'rates page closes the editor after a successful apply')
assert(workspace.includes('roomIds'), 'workspace sends physical unit ids')
assert(!workspace.includes('initialRoomIds'), 'reopening the editor does not restore the previous units')
assert(workspace.includes('previewToken'), 'apply requires the preview token')
assert(types.includes('publicOfferable: boolean'), 'RatePlan requires the flag')
assert(!pageSource.includes('mocks/db'), 'rates page does not read mock inventory')

assert(ratePlanSiteState({ code: 'catalog-test-100', publicOfferable: true }) === 'internal', 'test code stays internal even if the flag is true')
assert(ratePlanSiteState({ code: 'STANDARD', publicOfferable: false }) === 'admin-only', 'commercial flag false is admin-only')
assert(ratePlanSiteState({ code: 'STANDARD', publicOfferable: true }) === 'public-candidate', 'true is a candidate, not a guaranteed public booking')
assert(RATE_PLAN_SITE_LABEL.internal === 'Внутрішній / тест', 'internal label')
assert(enablingPublicOffer(false, true), 'false to true needs publication')
assert(!enablingPublicOffer(true, true), 'already public does not ask again')
assert(nextPublicOffer(false, true, false) === false, 'checkbox cannot turn public without confirmation')
assert(nextPublicOffer(false, true, true) === true, 'confirmation allows publication')
assert(nextPublicOffer(true, true, false) === true, 'already public stays without a new confirmation')
assert(PUBLIC_OFFER_CONFIRM_TITLE.length > 0 && PUBLIC_OFFER_CONFIRM_DETAIL.includes('publicOfferable'), 'confirmation explains the flag is not sufficient')
assert(PUBLIC_OFFER_CONFIRM_DETAIL.includes('нічні ціни'), 'confirmation says existing bookings keep night prices')

const idle = { busy: false, uncertain: false }
const started = beginRatePlanSave(idle)
assert(started?.busy === true, 'first save starts')
assert(beginRatePlanSave(started!) === null, 'second click is ignored')
assert(beginRatePlanSave(finishRatePlanSave('uncertain')) === null, 'timeout keeps the gate closed')
assert(beginRatePlanSave(finishRatePlanSave('error'))?.busy === true, 'validation error can be corrected and sent again')

assert(classifyRatePlanSaveError(new ApiError('timeout', 0, 'TIMEOUT')) === 'uncertain', 'timeout is uncertain')
assert(classifyRatePlanSaveError(new ApiError('down', 503)) === 'uncertain', '5xx is uncertain')
assert(classifyRatePlanSaveError(new ApiError('no', 403, 'FORBIDDEN')) === 'forbidden', 'permission error')
assert(classifyRatePlanSaveError(new ApiError('bad', 400, 'VALIDATION_ERROR', ['code: має містити лише великі латинські літери'])) === 'validation', 'validation error')
assert(RATE_PLAN_UNCERTAIN_MESSAGE.includes('Не надсилайте'), 'uncertain copy forbids a blind retry')
assert(RATE_PLAN_PRICE_NOTE.includes('не вибір номера'), 'tariff is not the room picker')

const uah = formatMoneyAmount('2000.00')
assert(uah.includes('₴') && !uah.includes('USD') && !uah.includes('$'), 'prices render in hryvnia')

const hooks = readFileSync(new URL('../hooks/useHotel.ts', import.meta.url), 'utf8')
const createHook = hooks.slice(hooks.indexOf('export function useCreateAdminRatePlan'))
const updateHook = hooks.slice(hooks.indexOf('export function useUpdateAdminRatePlan'))
assert(createHook.indexOf('retry: false') < createHook.indexOf('export function useAdminCancellationPolicies'), 'create tariff mutation does not retry')
assert(updateHook.indexOf('retry: false') < updateHook.indexOf('export function useAdminCancellationPolicies'), 'update tariff mutation does not retry')

console.log('PASS: admin rate plans parse publicOfferable without a mock fallback')
