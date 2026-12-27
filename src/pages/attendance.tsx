import { KeyRound } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { AttendanceSession } from '@/components/common/attendance-session'
import { EmptyState, Meter, PageHeader, Panel, RouteTabs, StatStrip } from '@/components/common/blocks'
import { DataTable } from '@/components/common/data-table'
import { Member } from '@/components/common/member'
import { StatusBadge } from '@/components/common/status-badge'
import { Button } from '@/components/ui/button'
import { openAttendanceForm } from '@/lib/attendance'
import { fmtDate, relativeDay, today, useAcademicYear } from '@/lib/dates'
import { pct, plural, sum } from '@/lib/format'
import { present } from '@/lib/metrics'
import { useCurrentUser, useDB, useStudentLookup } from '@/store/store'
import type { Activity, Student } from '@/types'

type View = 'sessions' | 'activities' | 'members'
const absent = (a: Activity) => a.participants.filter((p) => p.attendance === 'Absent').length

export default function Attendance({ view = 'sessions' }: { view?: View }) {
  const { student } = useCurrentUser()
  return student ? <MyAttendance me={student} /> : <BranchAttendance view={view} />
}

/** Activities of the chosen year where attendance has been marked, newest first. */
function useRecords() {
  const { activities } = useDB()
  const { inYear } = useAcademicYear()
  return activities.filter((a) => inYear(a.date) && present(a) + absent(a) > 0).sort((a, b) => b.date.localeCompare(a.date))
}

function BranchAttendance({ view }: { view: View }) {
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Attendance" description="Start a session on the day of an activity, and tell members its code." />
      <RouteTabs label="Attendance views" tabs={[{ to: '/attendance', label: 'Sessions', end: true }, { to: '/attendance/activities', label: 'Past records' }, { to: '/attendance/members', label: 'By member' }]} />
      {view === 'sessions' ? <Sessions /> : view === 'activities' ? <ActivityRecords /> : <MemberRecords />}
    </div>
  )
}

function Sessions() {
  const { activities } = useDB()
  const approved = activities.filter((a) => a.status === 'Approved').sort((a, b) => a.date.localeCompare(b.date))
  const ready = approved.filter((a) => a.date <= today())
  const next = approved.find((a) => a.date > today())
  if (ready.length) return <>{ready.map((a) => <AttendanceSession key={a.id} activity={a} />)}</>
  return (
    <div className="bg-card rounded-lg border">
      <EmptyState title="No activity today" body={next ? `The next one is ${next.title} on ${fmtDate(next.date)}. You can start its session that day.` : 'A session can be started on the day of an approved activity.'} />
    </div>
  )
}

function ActivityRecords() {
  const rows = useRecords()
  const navigate = useNavigate()
  const marked = sum(rows, (a) => present(a) + absent(a))
  return (
    <>
      <StatStrip stats={[{ label: 'Activities with attendance', value: rows.length }, { label: 'Marked present', value: sum(rows, present) }, { label: 'Marked absent', value: sum(rows, absent) }, { label: 'Average attendance', value: `${pct(sum(rows, present), marked)}%` }]} />
      <Panel flush>
        <DataTable
          rows={rows}
          search={(a) => a.title}
          searchLabel="Search activities"
          empty={{ title: 'No attendance this year' }}
          onRowClick={(a) => navigate(`/activities/${a.id}`)}
          columns={[
            { header: 'Activity', cell: (a) => <span className="font-medium">{a.title}</span>, sort: (a) => a.title },
            { header: 'Date', cell: (a) => <span className="whitespace-nowrap">{fmtDate(a.date)}</span>, sort: (a) => a.date },
            { header: 'Present', cell: present, sort: present, align: 'right' },
            { header: 'Absent', cell: absent, sort: absent, align: 'right' },
            { header: 'Attendance', cell: (a) => <Meter label={`Attendance at ${a.title}`} value={pct(present(a), present(a) + absent(a))} className="w-36" />, sort: (a) => pct(present(a), present(a) + absent(a)) },
          ]}
        />
      </Panel>
    </>
  )
}

function MemberRecords() {
  const records = useRecords()
  const { students } = useDB()
  const { name } = useStudentLookup()
  const navigate = useNavigate()
  const rows = students.map(({ id }) => {
    const own = records.flatMap((a) => a.participants.filter((p) => p.studentId === id && p.attendance !== 'Pending'))
    const came = own.filter((p) => p.attendance === 'Present').length
    return { id, came, missed: own.length - came, share: pct(came, own.length) }
  }).filter((r) => r.came + r.missed > 0).sort((a, b) => name(a.id).localeCompare(name(b.id)))
  return (
    <Panel flush>
      <DataTable
        rows={rows}
        search={(r) => name(r.id)}
        searchLabel="Search members"
        empty={{ title: 'No attendance this year' }}
        onRowClick={(r) => navigate(`/members/${r.id}`)}
        columns={[
          { header: 'Member', cell: (r) => <Member id={r.id} />, sort: (r) => name(r.id) },
          { header: 'Present', cell: (r) => r.came, sort: (r) => r.came, align: 'right' },
          { header: 'Absent', cell: (r) => r.missed, sort: (r) => r.missed, align: 'right' },
          { header: 'Attendance', cell: (r) => <Meter label={`Attendance of ${name(r.id)}`} value={r.share} className="w-36" />, sort: (r) => r.share },
        ]}
      />
    </Panel>
  )
}

function MyAttendance({ me }: { me: Student }) {
  const { activities } = useDB()
  const { inYear } = useAcademicYear()
  const navigate = useNavigate()
  const rows = activities
    .filter((a) => inYear(a.date) && (a.status === 'Approved' || a.status === 'Completed'))
    .flatMap((a) => {
      const mine = a.participants.find((p) => p.studentId === me.id)
      return mine ? [{ id: a.id, title: a.title, date: a.date, attendance: mine.attendance }] : []
    })
    .sort((a, b) => b.date.localeCompare(a.date))
  const count = (status: string) => rows.filter((r) => r.attendance === status).length
  const came = count('Present')
  const missed = count('Absent')
  const todays = rows.filter((r) => r.date === today() && r.attendance === 'Pending')
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Attendance" description="Mark your attendance with the session code, and see your record." />
      <Panel title="Mark attendance" description={todays.length ? `Today: ${todays.map((r) => r.title).join(', ')}. The Faculty Advisor gives you the code there.` : 'The Faculty Advisor gives you the code at the activity.'}>
        <Button onClick={() => openAttendanceForm(me)}><KeyRound />Enter session code</Button>
      </Panel>
      <StatStrip stats={[{ label: 'Present', value: came }, { label: 'Absent', value: missed }, { label: 'Attendance', value: came + missed ? `${pct(came, came + missed)}%` : 'None yet' }]} />
      <Panel title="My record" description={plural(rows.length, 'registered activity', 'registered activities')} flush>
        <DataTable
          rows={rows}
          empty={{ title: 'No registered activities this year' }}
          onRowClick={(r) => navigate(`/activities/${r.id}`)}
          columns={[
            { header: 'Activity', cell: (r) => <span className="font-medium">{r.title}</span>, sort: (r) => r.title },
            { header: 'Date', cell: (r) => <span className="whitespace-nowrap">{fmtDate(r.date)}<span className="text-muted-foreground block text-xs">{relativeDay(r.date)}</span></span>, sort: (r) => r.date },
            { header: 'Attendance', cell: (r) => <StatusBadge status={r.attendance} />, sort: (r) => r.attendance },
          ]}
        />
      </Panel>
    </div>
  )
}
