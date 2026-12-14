const MAX_MINUTES = 10080

export function readableReservationMinutes(value: string): string | null {
  const trimmed = value.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const minutes = Number(trimmed)
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_MINUTES) return null
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} хв`
  if (rest === 0) return `${hours} год`
  return `${hours} год ${rest} хв`
}

/** Remaining time for an explicit temporary reservation. Ordinary bookings return null. */
export function temporaryReservationNote(
  expiresAt: string | null | undefined,
  status: string,
  now = Date.now(),
): string | null {
  if (!expiresAt || (status !== 'PENDING' && status !== 'EXPIRED')) return null
  const end = Date.parse(expiresAt)
  if (!Number.isFinite(end)) return null
  const when = new Intl.DateTimeFormat('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(end))
  if (status === 'EXPIRED' || end <= now) {
    return `Резерв закінчився · ${when}`
  }
  const minutes = Math.max(1, Math.ceil((end - now) / 60_000))
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  const left = hours === 0 ? `${minutes} хв` : rest === 0 ? `${hours} год` : `${hours} год ${rest} хв`
  return `Очікує підтвердження · залишилось ${left} · до ${when}`
}

export function temporaryReservationExpired(expiresAt: string | null | undefined, status: string, now = Date.now()) {
  if (!expiresAt || status !== 'PENDING') return false
  const end = Date.parse(expiresAt)
  return Number.isFinite(end) && end <= now
}
