import type {
  AccommodationKind,
  AdminBookingSource,
  BookingSource,
  BookingStatus,
  DiscountType,
  PaymentMethod,
  PaymentStatus,
  RatePlanType,
  RoomBlockType,
  RoomStatus,
  RoomTypeKind,
  ServiceUnit,
  UserRole,
} from '@/types'

export const bookingStatusLabel: Record<BookingStatus, string> = {
  PENDING: 'Очікує підтвердження',
  CONFIRMED: 'Підтверджено',
  CHECKED_IN: 'Заселено',
  CHECKED_OUT: 'Виселено',
  CANCELLED: 'Скасовано',
  NO_SHOW: 'Не заїхав',
  EXPIRED: 'Резерв закінчився',
}

export const bookingSourceLabel: Record<BookingSource, string> = {
  website: 'Сайт',
  phone: 'Телефон',
  walk_in: 'Стійка',
  admin: 'Адмінпанель',
  partner: 'Партнер',
}

/** Backend BookingSource labels for admin bookings API. */
export const inquirySourceLabel = {
  INSTAGRAM: 'Instagram',
} as const

export const inquiryStatusLabel = {
  OPEN: 'Відкритий',
  CLOSED: 'Закритий',
} as const

export const inquiryReadinessLabel = {
  EXPLORING: 'Вивчає варіанти',
  AWAITING_GUEST: 'Чекаємо відповідь гостя',
  READY_TO_BOOK: 'Готовий бронювати',
  NOT_INTERESTED: 'Не зацікавлений',
  UNKNOWN: 'Не зазначено',
} as const

export const inquiryProcessingLabel = {
  NEW: 'Новий запит',
  IN_PROGRESS: 'В роботі',
  REQUIRES_REVIEW: 'Оновлено гостем',
  CONVERTED: 'Перетворено на бронювання',
  CLOSED: 'Закрито без бронювання',
} as const

export const adminBookingSourceLabel: Record<AdminBookingSource, string> = {
  WEBSITE: 'Сайт',
  ADMIN: 'Адмінпанель',
  PHONE: 'Телефон',
  EMAIL: 'Email',
  OTHER: 'Інше',
  INSTAGRAM: 'Instagram',
}

export const paymentStatusLabel: Record<PaymentStatus, string> = {
  unpaid: 'Не оплачено',
  deposit: 'Передплата',
  paid: 'Оплачено',
  refunded: 'Повернено',
}

export const paymentMethodLabel: Record<PaymentMethod, string> = {
  cash: 'Готівка',
  terminal: 'Термінал',
  invoice: 'Рахунок',
  online: 'Онлайн',
}

export const accommodationKindLabel: Record<AccommodationKind, string> = {
  room: 'Номер',
  house: 'Будиночок',
}

export const roomTypeKindLabel: Record<RoomTypeKind, string> = {
  ROOM: 'Номер',
  COTTAGE: 'Будиночок',
}

export const ratePlanTypeLabel: Record<RatePlanType, string> = {
  STANDARD: 'Стандартний',
  NON_REFUNDABLE: 'Без повернення',
  SPECIAL: 'Спеціальний',
}

export const roomStatusLabel: Record<RoomStatus, string> = {
  AVAILABLE: 'У роботі',
  MAINTENANCE: 'Обслуговування',
  OUT_OF_ORDER: 'Не працює',
  INACTIVE: 'Неактивний',
}

export const roomBlockTypeLabel: Record<RoomBlockType, string> = {
  MAINTENANCE: 'Обслуговування',
  OWNER_USE: 'Використання власником',
  OTHER: 'Інше',
}

export const serviceUnitLabel: Record<ServiceUnit, string> = {
  per_stay: 'За проживання',
  per_night: 'За ніч',
  per_person: 'За гостя',
}

export const discountTypeLabel: Record<DiscountType, string> = {
  percent: 'Відсоток',
  fixed: 'Фіксована сума',
}

export const userRoleLabel: Record<UserRole, string> = {
  owner: 'Власник',
  admin: 'Адміністратор',
  manager: 'Менеджер',
  receptionist: 'Ресепшен',
}

/** Invitation dialog and table — matches the backend invite email labels. */
export const staffInviteRoleLabel: Record<Exclude<UserRole, 'owner'>, string> = {
  admin: 'Адміністратор',
  manager: 'Менеджер',
  receptionist: 'Рецепціоніст',
}

export const HOLDING_STATUSES: BookingStatus[] = ['PENDING', 'CONFIRMED', 'CHECKED_IN']
