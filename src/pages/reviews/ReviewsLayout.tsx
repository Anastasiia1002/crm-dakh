import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { hasPermission } from '@/lib/permissions'
import { cn } from '@/lib/utils'

const sections = [
  { to: '/admin/reviews', label: 'Огляд', end: true, permission: 'reviews.read' as const },
  { to: '/admin/reviews/all', label: 'Усі відгуки', permission: 'reviews.read' as const },
  { to: '/admin/reviews/invitations', label: 'Історія розсилок', permission: 'reviews.invitations.read' as const },
  { to: '/admin/reviews/import', label: 'Імпорт', permission: 'reviews.moderate' as const },
  { to: '/admin/reviews/settings', label: 'Налаштування', permission: 'reviews.read' as const },
  { to: '/admin/reviews/choice', label: 'Choice', permission: 'integrations.read' as const },
]

export function ReviewsLayout() {
  const { user } = useAuth()
  const visible = sections.filter((section) => hasPermission(user, section.permission))

  return (
    <div className="space-y-6">
      <nav aria-label="Розділи відгуків" className="flex min-h-11 gap-1 overflow-x-auto scroll-thin border-b border-border">
        {visible.map((section) => (
          <NavLink
            key={section.to}
            to={section.to}
            end={section.end}
            className={({ isActive }) =>
              cn(
                '-mb-px inline-flex min-h-11 shrink-0 items-center rounded-t-md px-3 text-sm font-medium text-muted-foreground',
                isActive ? 'bg-primary/10 font-semibold text-primary shadow-[inset_0_-3px_0_0_var(--primary)]' : 'hover:text-foreground',
              )
            }
          >
            {section.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  )
}

export function ReviewDenied({ children }: { children: string }) {
  return <p className="text-sm text-muted-foreground">{children}</p>
}
