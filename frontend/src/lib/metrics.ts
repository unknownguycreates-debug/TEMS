import { format, isSameMonth, parseISO } from 'date-fns'
import { ACHIEVEMENT_TYPES } from '@/lib/constants'
import { ayMonths, isUpcoming } from '@/lib/dates'
import { sum } from '@/lib/format'
import type { Achievement, Activity, Database, Funding } from '@/types'

type InYear = (iso: string) => boolean

export const planned = (a: Activity) => sum(a.budget, (b) => b.planned)
export const spent = (a: Activity) => sum(a.budget, (b) => b.actual)
/** Students can still apply. */
export const isFundingOpen = (f: Funding) => f.status === 'Open' && isUpcoming(f.deadline)
export const used = (f: Funding) => sum(f.spending, (s) => s.amount)

/** Earlier terms of one member, across all positions. */
export const pastPositionsOf = (id: string, db: Database) => db.positions.flatMap((p) => p.history.filter((h) => h.studentId === id).map((h) => ({ ...h, name: p.name })))
export const positionsOf = (id: string, db: Database) => db.positions.filter((p) => p.holderId === id)
export const conductedBy = (id: string, db: Database) => db.activities.filter((a) => a.status === 'Completed' && a.conductedBy.includes(id))
export const attendedBy = (id: string, db: Database) => db.activities.filter((a) => a.participants.some((p) => p.studentId === id && p.attendance === 'Present'))

export function recordOf(id: string, db: Database, inYear: InYear = () => true) {
  return {
    conducted: conductedBy(id, db).filter((a) => inYear(a.date)).length,
    attended: attendedBy(id, db).filter((a) => inYear(a.date)).length,
    achievements: db.achievements.filter((a) => a.studentId === id && a.status === 'Verified' && inYear(a.date)).length,
  }
}

export const activitiesByMonth = (rows: Activity[], ay: number) =>
  ayMonths(ay).map((m) => {
    const list = rows.filter((a) => isSameMonth(parseISO(a.date), m))
    const conducted = list.filter((a) => a.status === 'Completed').length
    return { month: format(m, 'MMM'), conducted, planned: list.length - conducted }
  })

export const achievementsByType = (rows: Achievement[]) =>
  ACHIEVEMENT_TYPES.map((type) => ({ type, count: rows.filter((a) => a.type === type).length })).sort((a, b) => b.count - a.count)

export function yearSummary(db: Database, inYear: InYear) {
  const activities = db.activities.filter((a) => a.status !== 'Returned' && inYear(a.date)).sort((a, b) => a.date.localeCompare(b.date))
  const achievements = db.achievements.filter((a) => a.status !== 'Archived' && inYear(a.date))
  const funding = db.funding.filter((f) => inYear(f.deadline))
  const conducted = activities.filter((a) => a.status === 'Completed')
  return {
    activities, conducted, achievements, funding,
    upcoming: activities.filter((a) => a.status !== 'Completed' && isUpcoming(a.date)),
    verified: achievements.filter((a) => a.status === 'Verified'),
    registered: new Set(conducted.flatMap((a) => a.participants.map((p) => p.studentId))).size,
    received: sum(funding, (f) => f.received),
    used: sum(funding, used),
  }
}
