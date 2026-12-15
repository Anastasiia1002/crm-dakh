import type { LegacyReviewSettings, OwnerReviewSettings } from '@/lib/review-settings'

function owner(overrides: {
  preference?: Partial<OwnerReviewSettings['preference']>
  environment?: Partial<OwnerReviewSettings['environment']>
  effective?: Partial<OwnerReviewSettings['effective']>
  provider?: Partial<OwnerReviewSettings['provider']>
}): OwnerReviewSettings {
  return {
    contract: 'owner',
    preference: {
      persisted: false,
      hotelInvitesEnabled: false,
      hotelDelayHours: 3,
      invitationTtlDays: 30,
      hotelAutomationActivatedAt: null,
      restaurantInvitesEnabled: false,
      restaurantDelayHours: 3,
      restaurantCooldownDays: 14,
      ...overrides.preference,
    },
    environment: {
      hotelInvitesCeiling: null,
      deliveryEnabled: false,
      choiceEnabled: false,
      choiceSyncEnabled: false,
      workerEnabled: false,
      ...overrides.environment,
    },
    effective: {
      hotelScheduling: false,
      hotelDelivery: false,
      restaurantScheduling: false,
      restaurantDelivery: false,
      delivery: false,
      choiceSync: false,
      worker: false,
      inProcessWorker: false,
      externalScheduler: 'unknown',
      encryptionKeyReady: false,
      blockedByHotelCeiling: false,
      blockedByDeliverySwitch: true,
      ...overrides.effective,
    },
    provider: {
      email: 'not_configured',
      encryptionKey: 'not_configured',
      viber: 'unavailable',
      ...overrides.provider,
    },
    workerIntervalSeconds: 60,
  }
}

export const disabledReviewSettings = owner({})

export const deliveryBlockedReviewSettings = owner({
  preference: {
    persisted: true,
    hotelInvitesEnabled: true,
    hotelDelayHours: 5,
    invitationTtlDays: 14,
    hotelAutomationActivatedAt: '2026-12-14T12:00:00.000Z',
  },
  effective: {
    hotelScheduling: true,
    blockedByDeliverySwitch: true,
  },
  provider: { email: 'configured', encryptionKey: 'configured' },
  environment: { deliveryEnabled: false },
})

export const ceilingBlockedReviewSettings = owner({
  preference: {
    persisted: true,
    hotelInvitesEnabled: true,
    hotelAutomationActivatedAt: null,
  },
  environment: { hotelInvitesCeiling: false, deliveryEnabled: true },
  effective: {
    hotelScheduling: false,
    blockedByHotelCeiling: true,
    blockedByDeliverySwitch: false,
    delivery: true,
  },
  provider: { email: 'configured', encryptionKey: 'configured' },
})

export const missingProviderReviewSettings = owner({
  preference: {
    persisted: true,
    hotelInvitesEnabled: true,
    hotelAutomationActivatedAt: '2026-12-14T12:00:00.000Z',
  },
  environment: { deliveryEnabled: true, workerEnabled: true },
  effective: {
    hotelScheduling: true,
    hotelDelivery: false,
    delivery: true,
    worker: true,
    inProcessWorker: true,
    encryptionKeyReady: false,
    blockedByDeliverySwitch: false,
  },
  provider: { email: 'not_configured', encryptionKey: 'not_configured' },
})

export const legacyReviewSettings: LegacyReviewSettings = {
  contract: 'legacy',
  hotelInvitesEnabled: false,
  hotelDelayHours: 3,
  invitationTtlDays: 30,
  restaurantInvitesEnabled: false,
  deliveryEnabled: false,
  automationActivatedAt: null,
}

export const legacyReviewSettingsBody = {
  preference: {
    hotelInvitesEnabled: false,
    restaurantInvitesEnabled: false,
    hotelDelayHours: 3,
    restaurantDelayHours: 3,
    cooldownDays: 14,
    invitationTtlDays: 30,
  },
  environment: {
    deliveryEnabled: false,
    choiceEnabled: false,
    choiceSyncEnabled: false,
    workerEnabled: false,
  },
  effective: { delivery: false, choiceSync: false, worker: false },
  automationActivatedAt: null,
  workerIntervalSeconds: 60,
}
