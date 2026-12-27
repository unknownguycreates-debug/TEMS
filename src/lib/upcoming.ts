import { isUpcoming } from '@/lib/dates'
import type { Database } from '@/types'

/** The next college dates, activities and deadlines, soonest first. Funding deadlines are for the Faculty Advisor only. */
export const comingUp = (db: Database, manages: boolean) =>
  [
    ...db.activities.filter((a) => a.status === 'Approved').map((a) => ({ id: a.id, date: a.date, title: a.title, detail: a.category, to: `/activities/${a.id}` })),
    ...db.academic.map((d) => ({ id: d.id, date: d.date, title: d.title, detail: d.kind, to: '/calendar/dates' })),
    ...db.opportunities.filter((o) => o.status === 'Verified' && o.deadline).map((o) => ({ id: o.id, date: o.deadline, title: o.title, detail: 'Last date to apply', to: `/locker/${o.id}` })),
    ...db.funding.filter((f) => manages && f.status === 'Open').map((f) => ({ id: f.id, date: f.deadline, title: f.title, detail: 'Funding deadline', to: `/funding/${f.id}` })),
  ].filter((x) => isUpcoming(x.date)).sort((a, b) => a.date.localeCompare(b.date))
