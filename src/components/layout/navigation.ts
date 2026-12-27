import { Award, Banknote, Bell, CalendarCheck, CalendarDays, LayoutDashboard, MessagesSquare, UserCheck, UserRound, Users, type LucideIcon } from 'lucide-react'
import type { CurrentUser } from '@/store/store'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}
const item = (to: string, label: string, icon: LucideIcon): NavItem => ({ to, label, icon })

const DASHBOARD = item('/dashboard', 'Dashboard', LayoutDashboard)
const PROFILE = item('/profile', 'My Profile', UserRound)
const MEMBERS = item('/members', 'Member Profiles', Users)
const POSITIONS = item('/positions', 'Positions', UserCheck)
const SHARED = [
  item('/achievements', 'Achievements', Award),
  item('/activities', 'Activities', CalendarCheck),
  item('/calendar', 'Academic Calendar', CalendarDays),
  item('/reminders', 'Reminders', Bell),
  item('/messages', 'Messages', MessagesSquare),
  item('/funding', 'Funding', Banknote),
]

/** Every member student sees the same menu. The Faculty Advisor sets positions on member profiles, so has no Positions page. */
export const navigationFor = (user: CurrentUser) => (user.student ? [DASHBOARD, PROFILE, MEMBERS, POSITIONS, ...SHARED] : [DASHBOARD, MEMBERS, ...SHARED])
export const allNavItems = (user: CurrentUser) => (user.student ? navigationFor(user) : [...navigationFor(user), PROFILE])
