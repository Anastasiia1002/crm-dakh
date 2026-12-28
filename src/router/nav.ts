import {
  BarChart3,
  BedDouble,
  CalendarDays,
  ConciergeBell,
  ContactRound,
  House,
  MessageSquare,
  NotebookPen,
  Settings,
  Tags,
  Star,
  Ticket,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { Permission } from '@/lib/permissions'

export type NavItem = {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
  permission?: Permission
}

export const primaryNav: NavItem[] = [
  { to: '/admin', label: 'Огляд', icon: House, end: true, permission: 'dashboard.read' },
  { to: '/admin/analytics', label: 'Аналітика', icon: BarChart3, permission: 'analytics.read' },
  { to: '/admin/bookings', label: 'Бронювання', icon: NotebookPen, permission: 'bookings.read' },
  { to: '/admin/inquiries', label: 'Запити', icon: MessageSquare, permission: 'bookings.read' },
  { to: '/admin/calendar', label: 'Шахматка', icon: CalendarDays, permission: 'accommodations.read' },
  { to: '/admin/guests', label: 'Клієнти', icon: ContactRound, permission: 'guests.read' },
  { to: '/admin/accommodations', label: 'Номери та будиночки', icon: BedDouble, permission: 'accommodations.read' },
  { to: '/admin/rates', label: 'Ціни', icon: Tags, permission: 'pricing.read' },
  { to: '/admin/services', label: 'Послуги', icon: ConciergeBell, permission: 'services.read' },
  { to: '/admin/promo-codes', label: 'Промокоди', icon: Ticket, permission: 'promos.read' },
  { to: '/admin/reviews', label: 'Відгуки', icon: Star },
]

export const secondaryNav: NavItem[] = [
  { to: '/admin/settings', label: 'Налаштування', icon: Settings, permission: 'settings.read' },
  { to: '/admin/users', label: 'Користувачі', icon: Users },
]

export function titleForPath(pathname: string) {
  if (pathname === '/admin/bookings/new') return 'Нове бронювання'
  if (/^\/admin\/bookings\/[^/]+\/edit$/.test(pathname)) return 'Редагування бронювання'
  if (pathname.startsWith('/admin/bookings/')) return 'Бронювання'
  if (pathname.startsWith('/admin/inquiries/')) return 'Запит'
  if (pathname === '/admin/profile') return 'Мій профіль'
  if (pathname.startsWith('/admin/settings/email-templates')) return 'Шаблони листів'
  if (pathname.startsWith('/admin/guests/')) return 'Клієнт'
  const item = [...primaryNav, ...secondaryNav].find((entry) =>
    entry.end ? pathname === entry.to : pathname === entry.to || pathname.startsWith(`${entry.to}/`),
  )
  return item?.label ?? 'DAKH'
}
