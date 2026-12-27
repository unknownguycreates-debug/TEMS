import { Archive, Award, Banknote, Bell, CalendarCheck, CalendarDays, LayoutDashboard, ListTodo, MessagesSquare, UserRound, Users, type LucideIcon } from 'lucide-react'
import type { CurrentUser } from '@/store/store'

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
  item('/locker', 'Digital Locker', Archive),
  item('/calendar', 'Academic Calendar', CalendarDays),
  item('/reminders', 'Reminders', Bell),
  item('/messages', 'Messages', MessagesSquare),
  item('/funding', 'Funding', Banknote),
]

/** Both stakeholders see the same areas. Only the Faculty Advisor can manage records. */
export const navigationFor = (user: CurrentUser) => (user.student ? [DASHBOARD, PROFILE, ...SHARED] : [DASHBOARD, ...SHARED])
export const allNavItems = (user: CurrentUser) => (user.student ? navigationFor(user) : [...navigationFor(user), PROFILE])
