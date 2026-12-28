import { academicYearOf, ayLabel, fmtDate, fmtTime, isUpcoming } from '@/lib/dates'
import type { Database } from '@/types'

export interface CalendarEvent {
  id: string
  title: string
  date: string
  when: string
  details: string
  activity: boolean
}

/** College dates and approved activities still to come, soonest first. */
export const upcomingEvents = ({ academic, activities }: Database): CalendarEvent[] =>
  [
    ...academic.map((d) => ({ id: d.id, title: d.title, date: d.date, when: d.end ? `${fmtDate(d.date)} to ${fmtDate(d.end)}` : fmtDate(d.date), details: '', activity: false, last: d.end || d.date })),
    ...activities.filter((a) => a.status === 'Approved').map((a) => ({ id: a.id, title: a.title, date: a.date, when: `${fmtDate(a.date)}, ${fmtTime(a.time)}${a.venue ? `, ${a.venue}` : ''}`, details: a.description, activity: true, last: a.date })),
  ].filter((e) => isUpcoming(e.last)).sort((a, b) => a.date.localeCompare(b.date))

export interface YearCalendar {
  /** First calendar year of the academic year, as text. */
  id: string
  title: string
  events: CalendarEvent[]
}

/** The same events, one list for each academic year. */
export function yearCalendars(db: Database): YearCalendar[] {
  const events = upcomingEvents(db)
  return [...new Set(events.map((e) => academicYearOf(e.date)))].map((ay) => ({ id: String(ay), title: ayLabel(ay), events: events.filter((e) => academicYearOf(e.date) === ay) }))
}
