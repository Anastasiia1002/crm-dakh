import { apiRequest } from '@/lib/api-client'
import type {
  HotelBookingSettings,
  HotelBookingSettingsUpdate,
  HotelSettings,
  HotelSettingsUpdate,
} from '@/types'

export function getHotelSettings() {
  return apiRequest<HotelSettings>('/api/admin/hotel')
}

export function updateHotelSettings(patch: HotelSettingsUpdate) {
  return apiRequest<HotelSettings>('/api/admin/hotel', { method: 'PATCH', body: patch })
}

export function getHotelBookingSettings() {
  return apiRequest<HotelBookingSettings>('/api/admin/hotel/booking-settings')
}

export function updateHotelBookingSettings(patch: HotelBookingSettingsUpdate) {
  return apiRequest<HotelBookingSettings>('/api/admin/hotel/booking-settings', { method: 'PATCH', body: patch })
}
