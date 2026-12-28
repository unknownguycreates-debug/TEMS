import { addDays, format, parseISO } from 'date-fns'
import { Mail, Plus } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { PageHeader, Panel, RouteTabs } from '@/components/common/blocks'
import { DataTable } from '@/components/common/data-table'
import { CalendarView, type CalendarItem } from '@/components/common/month-calendar'
import { RecordActions, removeRecord } from '@/components/common/record-actions'
import { Button } from '@/components/ui/button'
import { yearCalendars } from '@/lib/calendar-email'
import { ACADEMIC_KINDS } from '@/lib/constants'
import { fmtDate, isUpcoming, useAcademicYear } from '@/lib/dates'
import { emailCalendar, emailEvent, openAcademicForm } from '@/lib/record-forms'
import { useCurrentUser, useDB } from '@/store/store'
import type { AcademicDate, Database } from '@/types'

function daysOf({ date, end }: AcademicDate) {
  const days = [date]
  while (end && days[days.length - 1] < end) days.push(format(addDays(parseISO(days[days.length - 1]), 1), 'yyyy-MM-dd'))
  return days
}

/** College dates, branch activities and application deadlines on one calendar. */
export const calendarItems = (db: Database, manages: boolean): CalendarItem[] => [
  ...db.academic.flatMap((d) => daysOf(d).map((date) => ({ id: `${d.id}-${date}`, date, title: d.title, kind: 'academic' as const, to: '/calendar/dates' }))),
  ...db.activities.filter((a) => a.status !== 'Returned').map((a) => ({ id: a.id, date: a.date, time: a.time, title: a.title, kind: 'activity' as const, to: `/activities/${a.id}` })),
  ...db.opportunities.filter((o) => o.status === 'Verified' && o.deadline).map((o) => ({ id: o.id, date: o.deadline, title: `Apply: ${o.title}`, kind: 'funding' as const, to: `/locker/${o.id}` })),
  ...db.funding.filter((f) => f.status === 'Open' || (manages && f.status === 'Applied')).map((f) => ({ id: f.id, date: f.deadline, title: `Closes: ${f.title}`, kind: 'funding' as const, to: `/funding/${f.id}` })),
]

export default function Calendar() {
  const { view = 'month' } = useParams()
  const db = useDB()
  const { ay, label, inYear } = useAcademicYear()
  const manage = useCurrentUser().manages
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Academic calendar" description="Semester dates, examinations, branch activities and application deadlines together." actions={manage && <>{yearCalendars(db).some((c) => c.id === String(ay)) && <Button variant="outline" onClick={() => emailCalendar(ay)}><Mail />Email calendar</Button>}<Button onClick={() => openAcademicForm()}><Plus />Add date</Button></>} />
      <RouteTabs label="Calendar views" tabs={[{ to: '/calendar', label: 'Month', end: true }, { to: '/calendar/week', label: 'Week' }, { to: '/calendar/dates', label: 'College dates' }]} />
      {view === 'dates' ? (
        <Panel title={`College dates, ${label}`} flush>
          <DataTable
            rows={db.academic.filter((d) => inYear(d.date)).sort((a, b) => a.date.localeCompare(b.date))}
            search={(d) => d.title}
            searchLabel="Search dates"
            filters={[{ label: 'Type', options: ACADEMIC_KINDS, match: (d, v) => d.kind === v }]}
            empty={{ title: 'No college dates this year' }}
            columns={[
              { header: 'Title', cell: (d) => <span className="font-medium">{d.title}</span>, sort: (d) => d.title },
              { header: 'Type', cell: (d) => d.kind, sort: (d) => d.kind },
              { header: 'Date', cell: (d) => (d.end ? `${fmtDate(d.date)} to ${fmtDate(d.end)}` : fmtDate(d.date)), sort: (d) => d.date },
            ]}
            rowActions={manage ? (d) => <>{isUpcoming(d.end || d.date) && <Button variant="ghost" size="icon-sm" aria-label={`Email ${d.title}`} title="Draft an email" onClick={() => emailEvent(d.id)}><Mail /></Button>}<RecordActions name={d.title} onEdit={() => openAcademicForm(d)} onDelete={() => removeRecord('academic', d.id, d.title)} /></> : undefined}
          />
        </Panel>
      ) : (
        <Panel flush><CalendarView key={view} mode={view === 'week' ? 'week' : 'month'} items={calendarItems(db, manage)} onAdd={manage ? (d) => openAcademicForm(undefined, d) : undefined} /></Panel>
      )}
    </div>
  )
}
