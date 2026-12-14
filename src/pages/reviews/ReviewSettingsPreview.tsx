import { useRef, useState } from 'react'
import { ApiError } from '@/lib/api-error'
import {
  ceilingBlockedReviewSettings,
  deliveryBlockedReviewSettings,
  disabledReviewSettings,
  legacyReviewSettings,
  missingProviderReviewSettings,
} from '@/lib/review-settings.fixtures'
import type { OwnerReviewSettings, ParsedReviewSettings, ReviewSettingsPatch } from '@/lib/review-settings'
import { ReviewSettingsPage } from '@/pages/reviews/ReviewSettingsPage'

const states: Record<string, ParsedReviewSettings> = {
  disabled: disabledReviewSettings,
  delivery: deliveryBlockedReviewSettings,
  ceiling: ceilingBlockedReviewSettings,
  provider: missingProviderReviewSettings,
  legacy: legacyReviewSettings,
}

function initialState(): ParsedReviewSettings {
  const name = new URLSearchParams(window.location.search).get('state') ?? 'disabled'
  return states[name] ?? disabledReviewSettings
}

export function ReviewSettingsPreview() {
  const [settings, setSettings] = useState(initialState)
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const access = new URLSearchParams(window.location.search).get('access') ?? 'edit'
  const fail = new URLSearchParams(window.location.search).get('fail') === '1'

  return (
    <div className="min-h-screen bg-background px-4 py-6 sm:px-8">
      <ReviewSettingsPage
        fixture={settings}
        access={{ view: access !== 'hidden', edit: access === 'edit' && settings.contract === 'owner' }}
        save={async (patch) => {
          if (fail) throw new ApiError('Некоректні дані запиту', 400, 'VALIDATION_ERROR')
          const current = settingsRef.current
          if (current.contract !== 'owner') {
            throw new ApiError('Сервер повернув застарілий формат налаштувань.', 200, 'REVIEW_SETTINGS_CONTRACT')
          }
          const next = applyLocal(current, patch)
          setSettings(next)
          return next
        }}
      />
    </div>
  )
}

function applyLocal(current: OwnerReviewSettings, patch: ReviewSettingsPatch): OwnerReviewSettings {
  const enabled = patch.hotelInvitesEnabled ?? current.preference.hotelInvitesEnabled
  const wasScheduling = current.preference.hotelInvitesEnabled && current.environment.hotelInvitesCeiling !== false && current.preference.hotelAutomationActivatedAt !== null
  const willSchedule = enabled && current.environment.hotelInvitesCeiling !== false
  const activated =
    willSchedule && !wasScheduling ? new Date().toISOString() : enabled ? current.preference.hotelAutomationActivatedAt : current.preference.hotelAutomationActivatedAt
  return {
    ...current,
    preference: {
      ...current.preference,
      persisted: true,
      hotelInvitesEnabled: enabled,
      hotelDelayHours: patch.hotelDelayHours ?? current.preference.hotelDelayHours,
      invitationTtlDays: patch.invitationTtlDays ?? current.preference.invitationTtlDays,
      hotelAutomationActivatedAt: activated,
    },
    effective: {
      ...current.effective,
      hotelScheduling: willSchedule && activated !== null,
    },
  }
}
