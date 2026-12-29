import { KeyRound, Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Meter, PageHeader, Panel, RouteTabs, RowList, StatStrip } from '@/components/common/blocks'
import { DataTable } from '@/components/common/data-table'
import { Member } from '@/components/common/member'
import { OpenSession } from '@/components/common/open-session'
import { StatusBadge } from '@/components/common/status-badge'
import { Button } from '@/components/ui/button'
import { absentIn, openAttendanceForm, openSessionForm, presentIn } from '@/lib/attendance'
import { fmtDate, relativeDay, useAcademicYear } from '@/lib/dates'
import { pct, sum } from '@/lib/format'
import { useLiveRecords } from '@/lib/records'
import { useCurrentUser, useDB, useStudentLookup } from '@/store/store'
import type { Student } from '@/types'

export default function Attendance({ view = 'sessions' }: { view?: 'sessions' | 'members' }) {
  const { student } = useCurrentUser()
  useLiveRecords()
  if (student) return <MyAttendance me={student} />
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Attendance" description="Start a session at any time, and tell members its code." actions={<Button onClick={openSessionForm}><Plus />Start session</Button>} />
      <RouteTabs label="Attendance views" tabs={[{ to: '/attendance', label: 'Sessions', end: true }, { to: '/attendance/members', label: 'By member' }]} />
      {view === 'sessions' ? <Sessions /> : <MemberRecords />}
    </div>
  )
}

/** Sessions of the chosen academic year, newest first. */
function useSessions() {
  const { sessions } = useDB()
  const { inYear } = useAcademicYear()
  return sessions.filter((s) => inYear(s.date)).sort((a, b) => b.startedAt.localeCompare(a.startedAt))
}

function Sessions() {
  const { sessions } = useDB()
  const past = useSessions().filter((s) => !s.code)
  const navigate = useNavigate()
  const present = sum(past, presentIn)
  const absent = sum(past, absentIn)
  return (
    <>
      {sessions.filter((s) => s.code).map((s) => <OpenSession key={s.id} session={s} />)}
      <StatStrip stats={[{ label: 'Past sessions', value: past.length }, { label: 'Marked present', value: present }, { label: 'Marked absent', value: absent }, { label: 'Average attendance', value: past.length ? `${pct(present, present + absent)}%` : 'None yet' }]} />
      <Panel title="Past sessions" flush>
        <DataTable
          rows={past}
          search={(s) => s.title}
          searchLabel="Search sessions"
          empty={{ title: 'No past sessions this year', body: 'A session is listed here once you end it.' }}
          onRowClick={(s) => navigate(`/attendance/${s.id}`)}
          columns={[
            { header: 'Session', cell: (s) => <span className="font-medium">{s.title}</span>, sort: (s) => s.title },
            { header: 'Date', cell: (s) => <span className="whitespace-nowrap">{fmtDate(s.date)}</span>, sort: (s) => s.date },
            { header: 'Present', cell: presentIn, sort: presentIn, align: 'right' },
            { header: 'Absent', cell: absentIn, sort: absentIn, align: 'right' },
            { header: 'Attendance', cell: (s) => <Meter label={`Attendance at ${s.title}`} value={pct(presentIn(s), s.members.length)} className="w-36" />, sort: (s) => pct(presentIn(s), s.members.length) },
          ]}
        />
      </Panel>
    </>
  )
}

function MemberRecords() {
  const sessions = useSessions()
  const { students } = useDB()
  const { name } = useStudentLookup()
  const navigate = useNavigate()
  const rows = students.map(({ id }) => {
    const own = sessions.flatMap((s) => s.members.filter((m) => m.studentId === id && m.status !== 'Pending'))
    const came = own.filter((m) => m.status === 'Present').length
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
  const rows = useSessions().flatMap((s) => {
    const mine = s.members.find((m) => m.studentId === me.id)
    return mine ? [{ id: s.id, title: s.title, date: s.date, status: mine.status }] : []
  })
  const atEvents = activities.filter((a) => inYear(a.date)).flatMap((a) => {
    const mine = a.participants.find((p) => p.studentId === me.id && p.attendance !== 'Pending')
    return mine ? [{ id: a.id, title: a.title, date: a.date, status: mine.attendance }] : []
  }).sort((a, b) => b.date.localeCompare(a.date))
  const came = rows.filter((r) => r.status === 'Present').length
  const missed = rows.filter((r) => r.status === 'Absent').length
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Attendance" description="Mark your attendance with the code you are told." actions={<Button onClick={() => openAttendanceForm(me)}><KeyRound />Mark attendance</Button>} />
      <StatStrip stats={[{ label: 'Present', value: came }, { label: 'Absent', value: missed }, { label: 'Attendance', value: came + missed ? `${pct(came, came + missed)}%` : 'None yet' }]} />
      <Panel title="Sessions" flush>
        <DataTable
          rows={rows}
          empty={{ title: 'No sessions yet this year' }}
          columns={[
            { header: 'Session', cell: (r) => <span className="font-medium">{r.title}</span>, sort: (r) => r.title },
            { header: 'Date', cell: (r) => <span className="whitespace-nowrap">{fmtDate(r.date)}<span className="text-muted-foreground block text-xs">{relativeDay(r.date)}</span></span>, sort: (r) => r.date },
            { header: 'Attendance', cell: (r) => <StatusBadge status={r.status} />, sort: (r) => r.status },
          ]}
        />
      </Panel>
      <Panel title="Events" description="Kept apart from the sessions above" flush>
        <RowList rows={atEvents} empty="No event attendance yet this year." render={(r) => ({ to: `/activities/${r.id}`, title: r.title, detail: fmtDate(r.date), aside: <StatusBadge status={r.status} /> })} />
      </Panel>
    </div>
  )
}
