import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { PersonAvatar } from '@/components/common/blocks'
import { Logo, MADE_BY } from '@/components/layout/brand'
import { navigationFor } from '@/components/layout/navigation'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { PORTAL_NAME, PORTAL_TAGLINE } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { unreadFor } from '@/lib/messages'
import { useCurrentUser, useDB } from '@/store/store'

export function SidebarContent({ collapsed = false, onNavigate, onToggle }: { collapsed?: boolean; onNavigate?: () => void; onToggle?: () => void }) {
  const user = useCurrentUser()
  const db = useDB()
  const unread = unreadFor(user.stakeholder, db, user.student?.id).length
  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex items-start justify-between gap-2 px-4 pt-4 pb-3', collapsed && 'justify-center px-2')}>
        {!collapsed && (
          <div>
            <Logo name="tems" className="h-14 dark:rounded-md dark:bg-white dark:p-1" />
            <p className="mt-2 text-[13px] leading-snug font-semibold">{PORTAL_NAME}</p>
            <p className="text-muted-foreground mt-0.5 text-xs">{PORTAL_TAGLINE}</p>
          </div>
        )}
        {onToggle && (
          <Button variant="ghost" size="icon-sm" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} onClick={onToggle} className="text-muted-foreground">
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
        )}
      </div>
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4 [scrollbar-width:thin]">
        <ul className="mt-2 grid gap-0.5">
          {navigationFor(user, db).map((n) => {
            const link = (
              <NavLink
                to={n.to}
                onClick={onNavigate}
                aria-label={collapsed ? n.label : undefined}
                className={({ isActive }) =>
                  cn('focus-visible:ring-ring flex h-9 items-center gap-2.5 rounded-md px-2.5 outline-none transition-colors focus-visible:ring-2', collapsed && 'justify-center px-0', isActive ? 'bg-secondary text-primary font-semibold' : 'text-foreground/80 hover:bg-muted hover:text-foreground')
                }
              >
                <n.icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
                {!collapsed && <span className="truncate">{n.label}</span>}
                {!collapsed && n.to === '/messages' && unread > 0 && <span className="bg-primary text-primary-foreground ml-auto flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold">{unread}<span className="sr-only"> unread</span></span>}
              </NavLink>
            )
            return <li key={n.to}>{collapsed ? <Tooltip><TooltipTrigger asChild>{link}</TooltipTrigger><TooltipContent side="right">{n.label}</TooltipContent></Tooltip> : link}</li>
          })}
        </ul>
      </nav>
      {!collapsed && <p className="text-muted-foreground px-4 pt-2 pb-3 text-xs">{MADE_BY}</p>}
      <NavLink to="/profile" onClick={onNavigate} aria-label="My profile" className={cn('hover:bg-muted focus-visible:ring-ring flex items-center gap-2.5 border-t px-4 py-3 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset', collapsed && 'justify-center px-2')}>
        <PersonAvatar name={user.name} photo={user.photo} className="bg-navy text-white" />
        {!collapsed && <span className="min-w-0"><span className="block truncate font-medium">{user.name}</span><span className="text-muted-foreground block truncate text-xs">{user.subtitle}</span></span>}
      </NavLink>
    </div>
  )
}
