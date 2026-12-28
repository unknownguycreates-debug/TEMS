import { Suspense, useEffect, useState, type ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { PartnerLogos } from '@/components/layout/brand'
import { CommandSearch } from '@/components/layout/command-search'
import { SidebarContent } from '@/components/layout/sidebar'
import { Topbar } from '@/components/layout/topbar'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { BACKEND } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useCurrentUser, useSession } from '@/store/store'

function PageSkeleton() {
  return (
    <div className="grid gap-6" role="status" aria-label="Loading page">
      <div className="grid gap-2"><Skeleton className="h-7 w-56" /><Skeleton className="h-4 w-80 max-w-full" /></div>
      <Skeleton className="h-24" />
      <Skeleton className="h-80" />
    </div>
  )
}

const COLLAPSE_KEY = 'sb-portal-sidebar'

export function AppLayout() {
  const session = useSession()
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(localStorage.getItem(COLLAPSE_KEY) === '1')
  const [menu, setMenu] = useState(false)
  const [search, setSearch] = useState(false)
  const section = pathname.split('/').slice(0, 3).join('/')
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [section])

  if (!session) return <Navigate to="/login" replace />
  const toggle = () => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? '0' : '1')
    setCollapsed(!collapsed)
  }
  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="bg-card focus:ring-ring sr-only z-50 rounded-md px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:ring-2">Skip to content</a>
      <aside className={cn('bg-card sticky top-0 hidden h-dvh shrink-0 border-r transition-[width] duration-200 lg:block', collapsed ? 'w-16' : 'w-62')}>
        <SidebarContent collapsed={collapsed} onToggle={toggle} />
      </aside>
      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="left" className="w-72 p-0" aria-describedby={undefined}>
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SidebarContent onNavigate={() => setMenu(false)} />
        </SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setMenu(true)} onSearch={() => setSearch(true)} />
        <main id="main" className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 md:px-6 lg:px-8">
          <Suspense fallback={<PageSkeleton />}><Outlet /></Suspense>
        </main>
        <footer className="bg-card border-t">
          <div className="mx-auto flex w-full max-w-[1360px] flex-wrap items-center justify-between gap-x-8 gap-y-4 px-4 py-4 md:px-6 lg:px-8">
            <PartnerLogos />
            <p className="text-muted-foreground max-w-sm text-xs">{BACKEND ? '' : 'Student branch prototype with sample data. '}This is not an official IEEE product.</p>
          </div>
        </footer>
      </div>
      <CommandSearch open={search} onOpenChange={setSearch} />
    </div>
  )
}

/** Views that only the Faculty Advisor uses. Member students go to the page they do use. */
export const ManagersOnly = ({ to, children }: { to: string; children: ReactNode }) => (useCurrentUser().manages ? children : <Navigate to={to} replace />)
