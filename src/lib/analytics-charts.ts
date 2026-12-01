import { ApiError } from '@/lib/api-error'

export type AnalyticsCharts = {
  timezone: string
  period: { from: string; to: string }
  createdBy: string | null
  authors: { id: string; label: string; kind: 'admin' | 'website' | 'unknown' }[]
  definitions: {
    creation: string
    creators: string
    sources: string
    occupancy: string
    unitNights: string
    authorOccupancy: string
  }
  creationTrend: { dateBasis: 'created'; points: { date: string; bookings: number }[] }
  creators: { dateBasis: 'created'; rows: { id: string; label: string; kind: string; bookings: number; percent: string }[] }
  sources: { dateBasis: 'created'; rows: { source: string; label: string; bookings: number; percent: string }[] }
  occupancy: {
    dateBasis: 'stay'
    scope: 'hotel' | 'author'
    scopeNote: string
    empty: boolean
    days: { date: string; occupiedNights: number; freeNights: number | null; sellableNights: number; percent: string | null }[]
    totals: { occupiedNights: number; freeNights: number | null; sellableNights: number; percent: string | null }
  }
  unitNights: {
    dateBasis: 'stay'
    rows: { roomId: string; label: string; roomTypeName: string; kind: string; nights: number; percent: string }[]
    total: number
  }
  breakdown: {
    rows: {
      group: 'source' | 'creator' | 'unit'
      label: string
      bookings: number | null
      bookingPercent: string | null
      unitNights: number | null
      unitNightPercent: string | null
    }[]
    totals: { bookings: number; unitNights: number }
  }
}

export function parseAnalyticsCharts(value: unknown): AnalyticsCharts {
  if (!isRecord(value)) throw invalid()
  const creation = isRecord(value.creationTrend) ? value.creationTrend : null
  const occupancy = isRecord(value.occupancy) ? value.occupancy : null
  const unitNights = isRecord(value.unitNights) ? value.unitNights : null
  const sources = isRecord(value.sources) ? value.sources : null
  const creators = isRecord(value.creators) ? value.creators : null
  const breakdown = isRecord(value.breakdown) ? value.breakdown : null
  const definitions = isRecord(value.definitions) ? value.definitions : null
  if (!creation || creation.dateBasis !== 'created' || !Array.isArray(creation.points)) throw invalid()
  if (!occupancy || occupancy.dateBasis !== 'stay' || !Array.isArray(occupancy.days)) throw invalid()
  if (!unitNights || unitNights.dateBasis !== 'stay' || !Array.isArray(unitNights.rows)) throw invalid()
  if (!sources || sources.dateBasis !== 'created' || !Array.isArray(sources.rows)) throw invalid()
  if (!creators || creators.dateBasis !== 'created' || !Array.isArray(creators.rows)) throw invalid()
  if (!breakdown || !Array.isArray(breakdown.rows) || !isRecord(breakdown.totals)) throw invalid()
  if (!definitions || typeof definitions.creation !== 'string' || typeof definitions.occupancy !== 'string') throw invalid()
  return value as AnalyticsCharts
}

function invalid(): ApiError {
  return new ApiError('Сервер повернув неповні дані аналітики.', 502, 'INVALID_RESPONSE')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
