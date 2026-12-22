import type { PricePeriodPresetId } from '@/lib/price-nights'

export const PRICE_WORKSPACE_PERIOD_PLACEHOLDER = 'Оберіть період'
export const PRICE_WORKSPACE_UNITS_PLACEHOLDER = 'Оберіть номери та будиночки'

export type PriceWorkspaceFormState = {
  preset: PricePeriodPresetId | ''
  roomIds: string[]
  firstNight: string
  lastNight: string
  price: string
  byWeekday: boolean
  weekdayPrices: string[]
  preview: null
  confirmReplace: boolean
  confirmBookings: boolean
  formError: string | null
  unitQuery: string
  pickerEpoch: number
}

const EMPTY_WEEKDAY_PRICES = ['', '', '', '', '', '', '']

export function emptyPriceWorkspaceForm(pickerEpoch = 0): PriceWorkspaceFormState {
  return {
    preset: '',
    roomIds: [],
    firstNight: '',
    lastNight: '',
    price: '',
    byWeekday: false,
    weekdayPrices: [...EMPTY_WEEKDAY_PRICES],
    preview: null,
    confirmReplace: false,
    confirmBookings: false,
    formError: null,
    unitQuery: '',
    pickerEpoch,
  }
}

export function isTestAccommodationUnit(
  unit: { name?: string | null; number: string },
  typeName?: string | null,
) {
  const haystack = `${unit.name ?? ''} ${unit.number} ${typeName ?? ''}`.toLowerCase()
  return /(^|[^a-zа-яіїєґ0-9])(test|тест|e2e|qa)([^a-zа-яіїєґ0-9]|$)/i.test(haystack)
}

export function isBulkSelectableAccommodation(
  unit: { id: string; name?: string | null; number: string; roomTypeId: string; active?: boolean },
  typeName?: string | null,
) {
  return unit.active !== false && !isTestAccommodationUnit(unit, typeName)
}

export function bulkSelectableAccommodationIds(
  rooms: readonly { id: string; name?: string | null; number: string; roomTypeId: string; active?: boolean }[],
  typeName: (roomTypeId: string) => string | undefined,
) {
  return rooms.filter((room) => isBulkSelectableAccommodation(room, typeName(room.roomTypeId))).map((room) => room.id)
}
