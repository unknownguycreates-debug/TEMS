import { formatDistanceToNow } from 'date-fns'
import { Bell, ChevronDown, KeyRound, LogOut, Menu, RotateCcw, Search, UserRound, UsersRound } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { PersonAvatar } from '@/components/common/blocks'
import { confirmAction } from '@/components/common/dialogs'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DEMO_STUDENT_ID } from '@/data/seed'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { logout, openPasswordForm } from '@/lib/account'
import { BACKEND, messageOf } from '@/lib/api'
import { FACULTY_LABEL, STUDENT_LABEL } from '@/lib/constants'
import { ayLabel, currentAY, setAcademicYear, useAcademicYear } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { eventsFor } from '@/lib/events'
import { useLiveNotifications } from '@/lib/records'
import { signIn, signOut, store, useCurrentUser, useDB, useNotifications } from '@/store/store'

const TITLES: Record<string, string> = {
  dashboard: 'Dashboard', profile: 'My Profile', members: 'Member Profiles', achievements: 'Achievements',
  activities: 'Activities', attendance: 'Attendance', calendar: 'Academic Calendar', reminders: 'Reminders', messages: 'Messages', tasks: 'Tasks', locker: 'Digital Locker', funding: 'Funding', events: 'Event Dashboards', 'event-reports': 'Event reports',
}

function Breadcrumb() {
  const { pathname } = useLocation()
  const db = useDB()
  const user = useCurrentUser()
  const [section, second] = pathname.split('/').filter(Boolean)
  const parent = TITLES[section] ?? 'Page not found'
  const record = [...db.activities, ...db.funding, ...db.tasks, ...db.opportunities, ...db.sessions, ...db.eventReports, ...eventsFor(db, user).map((e) => ({ id: e.id, title: e.activity.title }))].find((r) => r.id === second)?.title ?? db.students.find((s) => s.id === second)?.name
  const text = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, ' ')
  const tail = second ? (record ?? text(second)) : ''
  return (
    <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
      <ol className="flex items-center gap-2">
        <li className={cn('truncate', tail ? 'text-muted-foreground hidden sm:block' : 'font-semibold')}>
          {tail ? <Link className="hover:text-foreground" to={`/${section}`}>{parent}</Link> : parent}
        </li>
        {tail && <><li aria-hidden className="text-muted-foreground hidden sm:block">/</li><li aria-current="page" className="truncate font-semibold">{tail}</li></>}
      </ol>
    </nav>
  )
}

function NotificationMenu() {
  useLiveNotifications()
  const { items, unread, isRead, markRead, markAll } = useNotifications()
  const navigate = useNavigate()
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
          <Bell />
          {unread > 0 && <span className="bg-destructive absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white dark:text-background">{unread}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-88 max-w-[calc(100vw-2rem)] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="font-semibold">Notifications</p>
          {unread > 0 && <Button variant="link" size="xs" onClick={markAll}>Mark all as read</Button>}
        </div>
        {items.length ? (
          <ul className="max-h-80 divide-y overflow-y-auto">
            {items.slice(0, 6).map((n) => (
              <li key={n.id}>
                <button type="button" className="hover:bg-muted flex w-full gap-2.5 px-4 py-3 text-left" onClick={() => (markRead(n), navigate(n.link))}>
                  <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', isRead(n) ? 'bg-transparent' : 'bg-primary')} />
                  <span className="min-w-0"><span className="block font-medium">{n.title}</span><span className="text-muted-foreground block text-[13px]">{n.body}</span><span className="text-muted-foreground mt-0.5 block text-xs">{formatDistanceToNow(new Date(n.date), { addSuffix: true })}</span></span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="text-muted-foreground px-4 py-8 text-center">You are up to date.</p>}
        <div className="border-t p-2"><Button variant="ghost" size="sm" className="w-full" onClick={() => navigate('/reminders')}>View all</Button></div>
      </PopoverContent>
    </Popover>
  )
}

export function Topbar({ onMenu, onSearch }: { onMenu: () => void; onSearch: () => void }) {
  const user = useCurrentUser()
  const navigate = useNavigate()
  const { ay } = useAcademicYear()
  const other = user.student ? FACULTY_LABEL : STUDENT_LABEL
  const leave = () => {
    if (BACKEND) logout().catch((e) => toast.error(messageOf(e))) // The page then goes to sign-in by itself.
    else {
      signOut()
      navigate('/login')
    }
  }
  const switchLogin = () => {
    signIn(user.student ? { stakeholder: 'faculty', studentId: '' } : { stakeholder: 'student', studentId: DEMO_STUDENT_ID })
    navigate('/dashboard')
  }
  const reset = () =>
    confirmAction({ title: 'Reset demo data?', body: 'Every change you made in this browser is replaced with the original sample data.', confirmLabel: 'Reset data', destructive: true, onConfirm: () => (store.reset(), toast.success('Demo data reset')) })
  return (
    <div className="bg-card sticky top-0 z-30 flex h-14 items-center gap-2 border-b px-4 md:px-6">
      <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" aria-label="Open menu" onClick={onMenu}><Menu /></Button>
      <Breadcrumb />
      <button type="button" onClick={onSearch} className="border-input text-muted-foreground hover:bg-muted focus-visible:ring-ring hidden h-9 w-60 items-center gap-2 rounded-md border px-3 outline-none focus-visible:ring-2 xl:flex">
        <Search className="size-4" aria-hidden />Search<kbd className="ml-auto font-sans text-xs">Ctrl K</kbd>
      </button>
      <Button variant="ghost" size="icon" className="xl:hidden" aria-label="Search" onClick={onSearch}><Search /></Button>
      <Select value={String(ay)} onValueChange={(v) => setAcademicYear(Number(v))}>
        <SelectTrigger aria-label="Academic year" className="hidden h-9 sm:flex"><SelectValue /></SelectTrigger>
        <SelectContent>{[currentAY(), currentAY() - 1].map((y) => <SelectItem key={y} value={String(y)}>{ayLabel(y)}</SelectItem>)}</SelectContent>
      </Select>
      <ThemeToggle />
      <NotificationMenu />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-10 px-1.5" aria-label="Account menu"><PersonAvatar name={user.name} photo={user.photo} className="bg-navy text-white" /><ChevronDown className="text-muted-foreground hidden md:block" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel><span className="block">{user.name}</span><span className="text-muted-foreground block text-xs font-normal">{user.subtitle}</span></DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => navigate('/profile')}><UserRound />My profile</DropdownMenuItem>
          {BACKEND ? <DropdownMenuItem onSelect={openPasswordForm}><KeyRound />Change password</DropdownMenuItem> : (
            <>
              <DropdownMenuItem onSelect={switchLogin}><UsersRound />Switch to {other}</DropdownMenuItem>
              <DropdownMenuItem onSelect={reset}><RotateCcw />Reset demo data</DropdownMenuItem>
            </>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={leave}><LogOut />Sign out</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
