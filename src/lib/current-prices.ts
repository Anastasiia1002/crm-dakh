import type { CurrentPriceNight } from '@/types'

export const CURRENT_PRICES_MAX_NIGHTS = 62

export const CURRENT_PRICE_LABEL = {
  missing: 'Ціну не задано',
} as const

export const NIGHT_PRICE_LOCK_COPY = {
  occupied: 'Цю ніч займає активне бронювання. Ціну не можна змінити.',
  past: 'Не можна змінювати ціни за минулі ночі.',
} as const

export function currentPriceAmount(night: CurrentPriceNight): string | null {
  if (night.missing || !night.amount) return null
  return night.amount
}

/** Empty string when the night has no catalog price. Never substitutes zero. */
export function nightPriceDraft(night: CurrentPriceNight): string {
  return currentPriceAmount(night) ?? ''
}

/** Editable only when the server marked the cell unlocked and the actor can write prices. */
export function nightPriceCanEdit(night: CurrentPriceNight, canWrite: boolean): boolean {
  return canWrite && night.locked === false
}

export function nightPriceLockCopy(night: CurrentPriceNight): string | null {
  if (night.lockReason === 'occupied' || night.lockReason === 'past') {
    return NIGHT_PRICE_LOCK_COPY[night.lockReason]
  }
  return null
}
