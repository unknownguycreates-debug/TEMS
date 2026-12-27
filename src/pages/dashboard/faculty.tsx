import { Download, Eye, Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Columns, RankedBars } from '@/components/charts/charts'
import { Meter, PageHeader, Panel, PanelLink, RowList, StatStrip } from '@/components/common/blocks'
import { MessagesPanel } from '@/components/common/messages-panel'
import { ReportDialog, savePdf } from '@/components/common/report-dialog'
import { StatusBadge } from '@/components/common/status-badge'
import { Button } from '@/components/ui/button'
import { fmtShort, relativeDay, today, useAcademicYear } from '@/lib/dates'
import type { ReportData } from '@/lib/export'
import { inr, inrShort, pct, plural } from '@/lib/format'
import { achievementsByType, activitiesByMonth, recordOf, used, yearSummary } from '@/lib/metrics'
import { openActivityForm } from '@/lib/record-forms'
import { buildReports } from '@/lib/reports'
import { eventsFor, turnoutOf } from '@/lib/events'
import { currentSprint, donePoints, isOverdue, pointsOf, TASK_STATUSES } from '@/lib/tasks'
import { comingUp } from '@/lib/upcoming'
import { useDB, useStudentLookup } from '@/store/store'

export default function FacultyDashboard() {
  const db = useDB()
  const navigate = useNavigate()
  const { name } = useStudentLookup()
  const { ay, label, inYear } = useAcademicYear()
  const [preview, setPreview] = useState<ReportData | null>(null)
  const y = yearSummary(db, inYear)
  const reports = buildReports(db, label, inYear)
  const waiting = [
    ...db.activities.filter((a) => a.status === 'Proposed').map((a) => ({ id: a.id, title: a.title, detail: `Activity proposed for ${fmtShort(a.date)}`, to: `/activities/${a.id}`, status: 'Proposed' })),
    ...db.achievements.filter((a) => a.status === 'Pending').map((a) => ({ id: a.id, title: a.title, detail: `Achievement by ${name(a.studentId)}`, to: '/achievements', status: 'Pending' })),
    ...db.funding.filter((f) => f.status === 'Applied').map((f) => ({ id: f.id, title: f.title, detail: `Funding of ${inr(f.amount)}`, to: `/funding/${f.id}`, status: 'Applied' })),
  ]
  waiting.push(
    ...db.tasks.filter((t) => t.status === 'In review').map((t) => ({ id: t.id, title: t.title, detail: `Proof from ${name(t.studentId)}`, to: `/tasks/${t.id}`, status: 'In review' })),
    ...db.opportunities.filter((o) => o.status === 'To verify').map((o) => ({ id: o.id, title: o.title, detail: `Opportunity from ${o.provider}`, to: `/locker/${o.id}`, status: 'To verify' })),
  )
  const sprint = currentSprint(db.sprints)
  const sprintTasks = db.tasks.filter((t) => t.sprintId === sprint?.id)
  const late = db.tasks.filter(isOverdue).sort((a, b) => a.due.localeCompare(b.due))
  const active = db.students.map((s) => { const r = recordOf(s.id, db, inYear); return { name: s.name, total: r.conducted + r.attended + r.achievements } }).sort((a, b) => b.total - a.total).slice(0, 6)
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader
        title="Branch overview"
        description={waiting.length ? `${plural(waiting.length, 'item')} waiting for your decision.` : 'Nothing is waiting for your decision.'}
        actions={<><Button variant="outline" onClick={() => savePdf(reports[0])}><Download />Annual report</Button><Button onClick={() => openActivityForm({ onDone: (id) => navigate(`/activities/${id}`) })}><Plus />Add activity</Button></>}
      />
      <StatStrip
        stats={[
          { label: 'Member students', value: db.students.length, to: '/members' },
          { label: 'Activities conducted', value: y.conducted.length, note: `${y.activities.length - y.conducted.length} more planned`, to: '/activities' },
          { label: 'Achievements', value: y.verified.length, note: 'Verified this year', to: '/achievements' },
          { label: 'Funding received', value: inrShort(y.received), note: `${pct(y.used, y.received)}% used`, to: '/funding' },
        ]}
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Panel title="Waiting for you" className="lg:col-span-3" flush>
          <RowList rows={waiting} empty="You are up to date." render={(w) => ({ to: w.to, title: w.title, detail: w.detail, aside: <StatusBadge status={w.status} /> })} />
        </Panel>
        <MessagesPanel className="lg:col-span-2" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Event dashboards" action={<PanelLink to="/events">All events</PanelLink>} flush>
          <RowList rows={eventsFor(db, { id: 'faculty', manages: true }).filter((e) => e.event.status === 'Open').slice(0, 4)} empty="No event is running." render={({ id, activity: a, event }) => ({ to: `/events/${id}`, title: a.title, detail: `${plural(a.participants.length, 'member')} registered, ${event.tasks.filter((t) => t.status === 'Done').length} of ${event.tasks.length} tasks done`, aside: <span className="text-muted-foreground text-[13px]">{relativeDay(a.date)}</span> })} />
        </Panel>
        <Panel title="Event reports" action={<PanelLink to="/event-reports">All reports</PanelLink>} flush>
          <RowList rows={db.eventReports.slice(0, 4)} empty="A report appears here when you close an event." render={(r) => ({ to: `/event-reports/${r.id}`, title: r.title, detail: `${fmtShort(r.date)}, ${plural(r.members.length, 'member')} registered`, aside: <span className="text-[13px] font-semibold">{turnoutOf(r)}% turnout</span> })} />
        </Panel>
        <Panel title="Current sprint" action={<PanelLink to="/tasks">Open board</PanelLink>}>
          {sprint ? (
            <>
              <p className="font-medium">{sprint.name}</p>
              <p className="text-muted-foreground">{sprint.start > today() ? `Starts ${fmtShort(sprint.start)}` : `Ends ${fmtShort(sprint.end)}, ${relativeDay(sprint.end).toLowerCase()}`}</p>
              <Meter className="mt-3" label="Story points done" value={pct(donePoints(sprintTasks), pointsOf(sprintTasks))} />
              <dl className="mt-4 grid grid-cols-4 gap-2">{TASK_STATUSES.map((s) => <div key={s}><dt className="text-muted-foreground text-[13px]">{s}</dt><dd className="text-lg font-semibold">{sprintTasks.filter((t) => t.status === s).length}</dd></div>)}</dl>
            </>
          ) : <p className="text-muted-foreground">No sprint yet.</p>}
        </Panel>
        <Panel title="Overdue tasks" action={<PanelLink to="/tasks/progress">Student progress</PanelLink>} flush>
          <RowList rows={late.slice(0, 4)} empty="Nobody is late." render={(t) => ({ to: `/tasks/${t.id}`, title: t.title, detail: name(t.studentId), aside: <span className="text-destructive text-[13px] font-semibold">{relativeDay(t.due)}</span> })} />
        </Panel>
        <Panel title="Activities by month" description={`Conducted and still planned, ${label}`}>
          <Columns stacked data={activitiesByMonth(y.activities, ay)} x="month" series={[{ key: 'conducted', label: 'Conducted' }, { key: 'planned', label: 'Planned', color: 'var(--chart-muted)' }]} label="Activities by month" />
        </Panel>
        <Panel title="Coming up" action={<PanelLink to="/calendar">Open calendar</PanelLink>} flush>
          <RowList rows={comingUp(db, true).slice(0, 6)} empty="Nothing scheduled." render={(u) => ({ to: u.to, title: u.title, detail: u.detail, aside: <span className="text-right"><span className="block font-semibold">{fmtShort(u.date)}</span><span className="text-muted-foreground block text-xs">{relativeDay(u.date)}</span></span> })} />
        </Panel>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Achievements by type" action={<PanelLink to="/achievements">All</PanelLink>}>
          <RankedBars data={achievementsByType(y.verified).map((a) => ({ type: a.type, count: a.count }))} x="type" series={[{ key: 'count', label: 'Verified' }]} label="Verified achievements by type" />
        </Panel>
        <Panel title="Most active members" description="Activities conducted, attended and achievements" action={<PanelLink to="/members">All members</PanelLink>}>
          <RankedBars data={active} x="name" series={[{ key: 'total', label: 'Total' }]} label="Most active members" />
        </Panel>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Funds in use" action={<PanelLink to="/funding">All funding</PanelLink>}>
          <ul className="grid gap-5">
            {y.funding.filter((f) => f.received).map((f) => <li key={f.id}><p className="font-medium">{f.title}</p><Meter className="mt-2" label={`${f.title} used`} value={pct(used(f), f.received)} /><p className="text-muted-foreground mt-1 text-[13px]">{inr(used(f))} of {inr(f.received)}</p></li>)}
            {!y.received && <li className="text-muted-foreground">No funds received this year.</li>}
          </ul>
        </Panel>
        <Panel title="Reports" description="Preview, then save as PDF or CSV" flush>
          <RowList rows={reports} empty="" render={(r) => ({ title: r.title, aside: <Button variant="outline" size="sm" aria-label={`Preview ${r.title}`} onClick={() => setPreview(r)}><Eye />Preview</Button> })} />
        </Panel>
      </div>
      <ReportDialog report={preview} onClose={() => setPreview(null)} />
    </div>
  )
}
