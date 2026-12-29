import { Archive, Award, Banknote, Bell, CalendarCheck, CalendarDays, ClipboardCheck, LayoutDashboard, ListTodo, MessagesSquare, PanelsTopLeft, UserRound, Users, type LucideIcon } from 'lucide-react'
import { eventsFor } from '@/lib/events'
import type { CurrentUser } from '@/store/store'
import type { Database } from '@/types'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}
const item = (to: string, label: string, icon: LucideIcon): NavItem => ({ to, label, icon })

const DASHBOARD = item('/dashboard', 'Dashboard', LayoutDashboard)
const PROFILE = item('/profile', 'My Profile', UserRound)
const SHARED = [
  item('/members', 'Member Profiles', Users),
  item('/tasks', 'Tasks', ListTodo),
  item('/achievements', 'Achievements', Award),
  item('/activities', 'Activities', CalendarCheck),
  item('/attendance', 'Attendance', ClipboardCheck),
  item('/locker', 'Digital Locker', Archive),
  item('/funding', 'Funding', Banknote),
  item('/calendar', 'Academic Calendar', CalendarDays),
  item('/reminders', 'Reminders', Bell),
  item('/messages', 'Messages', MessagesSquare),
]
const EVENTS = item('/events', 'Event Dashboards', PanelsTopLeft)

/** Every member student sees the same areas. Event dashboards appear only for those on the team of an open event. */
export const navigationFor = (user: CurrentUser, db: Database) =>
  user.student ? [DASHBOARD, PROFILE, ...(eventsFor(db, user).length ? [EVENTS] : []), ...SHARED] : [DASHBOARD, EVENTS, ...SHARED.filter((n) => user.chats || n.to !== '/messages')]
export const allNavItems = (user: CurrentUser, db: Database) => (user.student ? navigationFor(user, db) : [...navigationFor(user, db), PROFILE])
