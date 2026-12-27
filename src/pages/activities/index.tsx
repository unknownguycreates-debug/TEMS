import { KeyRound, Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader, Panel, StatStrip } from '@/components/common/blocks'
import { DataTable } from '@/components/common/data-table'
import { StatusBadge } from '@/components/common/status-badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { openAttendanceForm } from '@/lib/attendance'
import { ACTIVITY_CATEGORIES } from '@/lib/constants'
import { fmtDate, fmtTime, relativeDay, useAcademicYear } from '@/lib/dates'
import { present, recordOf, yearSummary } from '@/lib/metrics'
import { openActivityForm } from '@/lib/record-forms'
import { useCurrentUser, useDB, useStudentLookup } from '@/store/store'

export default function Activities() {
  const db = useDB()
  const user = useCurrentUser()
  const navigate = useNavigate()
  const { name } = useStudentLookup()
  const { inYear, label } = useAcademicYear()
  const [view, setView] = useState('planned')
  const me = user.student
  const y = yearSummary(db, inYear)
  const mine = me && recordOf(me.id, db, inYear)
  const attended = (id: string) => db.activities.find((a) => a.id === id)?.participants.find((p) => p.studentId === me?.id)
  const conducted = [...y.conducted].reverse()
  const rows = {
    planned: db.activities.filter((a) => a.status !== 'Completed' && inYear(a.date) && (a.status !== 'Returned' || user.manages || a.proposedBy === me?.id)).sort((a, b) => a.date.localeCompare(b.date)),
    conducted,
    mineConducted: conducted.filter((a) => me && a.conductedBy.includes(me.id)),
    mineAttended: conducted.filter((a) => attended(a.id)?.attendance === 'Present'),
  }[view] ?? []
  const past = view !== 'planned'
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Activities" description={`What the branch has conducted and plans to conduct in ${label}.`} actions={<>{me && <Button variant="outline" onClick={() => openAttendanceForm(me)}><KeyRound />Mark attendance</Button>}<Button onClick={() => openActivityForm({ proposedBy: me?.id, onDone: (id) => navigate(`/activities/${id}`) })}><Plus />{user.manages ? 'Add activity' : 'Propose activity'}</Button></>} />
      <StatStrip
        stats={[
          { label: 'Conducted', value: y.conducted.length, note: 'By the branch' }, { label: 'Planned', value: y.activities.length - y.conducted.length },
          ...(mine ? [{ label: 'Conducted by me', value: mine.conducted }, { label: 'Attended by me', value: mine.attended }] : [{ label: 'Members who took part', value: y.tookPart, note: `of ${db.students.length}` }, { label: 'Waiting for approval', value: y.activities.filter((a) => a.status === 'Proposed').length }]),
        ]}
      />
      <Panel flush>
        <div className="overflow-x-auto border-b px-5 py-3">
          <Tabs value={view} onValueChange={setView}><TabsList><TabsTrigger value="planned">Planned</TabsTrigger><TabsTrigger value="conducted">Conducted</TabsTrigger>{me && <><TabsTrigger value="mineConducted">Conducted by me</TabsTrigger><TabsTrigger value="mineAttended">Attended by me</TabsTrigger></>}</TabsList></Tabs>
        </div>
        <DataTable
          key={view}
          rows={rows}
          search={(a) => `${a.title} ${a.conductedBy.map(name).join(' ')}`}
          searchLabel="Search activities"
          filters={[{ label: 'Category', options: ACTIVITY_CATEGORIES, match: (a, v) => a.category === v }]}
          empty={{ title: 'No activities here yet', body: view === 'planned' ? 'New plans appear once they are added.' : 'They appear after the activity is marked as conducted.' }}
          onRowClick={(a) => navigate(`/activities/${a.id}`)}
          columns={[
            { header: 'Activity', cell: (a) => <span className="block max-w-72 whitespace-normal"><span className="block font-medium">{a.title}</span><span className="text-muted-foreground text-xs">{a.category}</span></span>, sort: (a) => a.title },
            { header: 'Date', cell: (a) => <span className="whitespace-nowrap">{fmtDate(a.date)}<span className="text-muted-foreground block text-xs">{past ? fmtTime(a.time) : relativeDay(a.date)}</span></span>, sort: (a) => a.date },
            { header: 'Conducted by', cell: (a) => <span className="block max-w-56 whitespace-normal">{a.conductedBy.map(name).join(', ') || 'Not set'}</span> },
            { header: past ? 'Attended' : 'Registered', cell: (a) => (past ? `${present(a)} of ${a.participants.length}` : `${a.participants.length} of ${a.seats}`), sort: (a) => a.participants.length, align: 'right' },
            ...(past ? [] : [{ header: 'Status', cell: (a: (typeof rows)[number]) => <StatusBadge status={a.status} />, sort: (a: (typeof rows)[number]) => a.status }]),
          ]}
        />
      </Panel>
    </div>
  )
}
