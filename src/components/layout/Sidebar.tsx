import { NavLink } from 'react-router-dom'
import { Logo } from '@/components/brand/Logo'
import { useAuth } from '@/hooks/useAuth'
import { hasPermission } from '@/lib/permissions'
import { canReadAnalytics } from '@/lib/roles'
import { canAccessUsersPage } from '@/lib/users-page-tabs'
import { prefetchAdminRoute } from '@/lib/route-prefetch'
import { primaryNav, secondaryNav, type NavItem } from '@/router/nav'
import { cn } from '@/lib/utils'

function NavGroup({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  return (
    <div className="space-y-0.5 px-2">
      {items.map((item) => {
        const Icon = item.icon
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            onFocus={() => prefetchAdminRoute(item.to)}
            onPointerEnter={() => prefetchAdminRoute(item.to)}
            className={({ isActive }) =>
              cn(
                'flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-[13.5px] tracking-wide text-sidebar-muted transition-colors',
                isActive
                  ? 'bg-sidebar-active text-sidebar-foreground shadow-[inset_3px_0_0_0_var(--sidebar-mark)]'
                  : 'hover:bg-sidebar-active/70 hover:text-sidebar-foreground',
              )
            }
          >
            <Icon className="size-[18px] shrink-0" strokeWidth={1.5} />
            <span>{item.label}</span>
          </NavLink>
        )
      })}
    </div>
  )
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth()
  const primaryItems = primaryNav.filter((item) => {
    if (item.to === '/admin/analytics') return canReadAnalytics(user)
    if (item.to === '/admin/reviews') return hasPermission(user, 'reviews.read') || hasPermission(user, 'reviews.invitations.read')
    if (item.permission) return hasPermission(user, item.permission)
    return true
  })
  const secondaryItems = secondaryNav.filter((item) => {
    if (item.to === '/admin/users') return canAccessUsersPage(user)
    if (item.permission) return hasPermission(user, item.permission)
    return true
  })

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="px-5 pt-6 pb-5">
        <Logo className="w-full max-w-[10.5rem]" />
        <p className="mt-3 text-[10px] tracking-[0.22em] text-sidebar-muted uppercase">Адмінпанель</p>
        {import.meta.env.MODE === 'staging' ? (
          <p className="mt-2 text-[10px] tracking-[0.14em] text-sidebar-mark uppercase">Тестове середовище</p>
        ) : null}
      </div>
      <nav aria-label="Розділи CRM" className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 overflow-y-auto scroll-thin">
          <NavGroup items={primaryItems} onNavigate={onNavigate} />
        </div>
        <div className="border-t border-sidebar-border py-3">
          <NavGroup items={secondaryItems} onNavigate={onNavigate} />
        </div>
      </nav>
    </div>
  )
}
