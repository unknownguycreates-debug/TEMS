import { formatDistanceToNow } from 'date-fns'
import { Check, KeyRound, Pencil, Plus, Send, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Facts, Meter, PageHeader, Panel, PanelLink, RouteTabs, RowList, StatStrip } from '@/components/common/blocks'
import { CodePanel } from '@/components/common/code-panel'
import { DataTable } from '@/components/common/data-table'
import { AttachedFiles, FileUpload } from '@/components/common/file-upload'
import { Member } from '@/components/common/member'
import { RecordActions, removeRecord } from '@/components/common/record-actions'
import { StatusBadge } from '@/components/common/status-badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { daysUntil, fmtDate, fmtShort, fmtTime, relativeDay } from '@/lib/dates'
import { canClose, canEnter, canMoveTask, closeEvent, countOf, endEventCode, EVENT_TASK_STATUSES as STATUSES, isLate, openEventTaskForm, openRegisterForm, openTeamForm, postUpdate, removeTask, setAttendance, setFiles, setTaskStatus, startEventCode } from '@/lib/events'
import { pct } from '@/lib/format'
import { useLiveRecords } from '@/lib/records'
import { NotFound } from '@/pages/not-found'
import { useCurrentUser, useDB, useStudentLookup } from '@/store/store'
import type { Activity, EventDashboard as EventRecord, EventTask } from '@/types'

interface Props {
  e: EventRecord
  a: Activity
}

/** The workspace of one event. The chosen team and the Faculty Advisor use the same pages. */
export default function EventDashboard() {
  const { id, tab = 'overview' } = useParams()
  const db = useDB()
  const user = useCurrentUser()
  const navigate = useNavigate()
  const e = db.events.find((x) => x.id === id && canEnter(x, user))
  const a = db.activities.find((x) => x.id === e?.activityId)
  useLiveRecords()
  if (!e || !a) return <NotFound what="event dashboard" />
  const report = db.eventReports.find((r) => r.activityId === a.id)
  const base = `/events/${e.id}`
  const Tab = { registrations: Registrations, tasks: Tasks, updates: Updates }[tab] ?? Overview
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader
        title={a.title}
        description={`${a.category}. ${fmtDate(a.date)}, ${fmtTime(a.time)}. ${a.venue || 'Venue to be announced'}.`}
        badge={<StatusBadge status={e.status} />}
        actions={
          user.manages && (
            <>
              {report && <Button asChild><Link to={`/event-reports/${report.id}`}>Open report</Link></Button>}
              {canClose(e, a) && <Button onClick={() => closeEvent(e, a, (r) => navigate(`/event-reports/${r}`))}>Close event</Button>}
              {e.status === 'Closed' && <Button variant="outline" onClick={() => removeRecord('events', e.id, `${a.title} dashboard`, () => navigate('/events'))}><Trash2 />Delete dashboard</Button>}
            </>
          )
        }
      />
      {e.status === 'Closed' && <p className="bg-warning-soft rounded-md px-4 py-3">This event is closed, and its team can no longer open this dashboard. The report stays when you delete it.</p>}
      <RouteTabs label="Event sections" tabs={[{ to: base, label: 'Overview', end: true }, { to: `${base}/registrations`, label: 'Attendance' }, { to: `${base}/tasks`, label: 'Tasks' }, { to: `${base}/updates`, label: 'Updates and files' }]} />
      <Tab e={e} a={a} />
    </div>
  )
}

function Overview({ e, a }: Props) {
  const user = useCurrentUser()
  const { name } = useStudentLookup()
  const done = e.tasks.filter((t) => t.status === 'Done').length
  const open = e.tasks.filter((t) => t.status !== 'Done').sort((x, y) => x.due.localeCompare(y.due))
  const left = daysUntil(a.date)
  return (
    <>
      <StatStrip
        stats={[
          { label: 'Registered', value: `${a.participants.length} of ${a.seats}`, to: `/events/${e.id}/registrations` },
          { label: 'Present', value: countOf(a, 'Present'), to: `/events/${e.id}/registrations` },
          { label: 'Tasks done', value: `${done} of ${e.tasks.length}`, to: `/events/${e.id}/tasks` },
          left > 0 ? { label: 'Days to go', value: left } : { label: 'Event day', value: relativeDay(a.date) },
        ]}
      />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="grid grid-cols-1 gap-6 lg:col-span-2">
          <Panel title="Open tasks" action={<PanelLink to={`/events/${e.id}/tasks`}>All tasks</PanelLink>} flush>
            <div className="px-5 pb-4"><Meter label="Event tasks done" value={pct(done, e.tasks.length)} /></div>
            <RowList rows={open.slice(0, 5)} empty="Nothing is waiting." render={(t) => ({ title: t.title, detail: `${name(t.studentId)}, due ${fmtShort(t.due)}`, aside: <StatusBadge status={isLate(t) ? 'Overdue' : t.status} /> })} />
          </Panel>
          <Panel title="Latest updates" action={<PanelLink to={`/events/${e.id}/updates`}>All updates</PanelLink>} flush>
            <RowList rows={e.updates.slice(0, 3)} empty="No updates yet." render={(u) => ({ title: u.body, detail: u.by, aside: <span className="text-muted-foreground text-xs">{formatDistanceToNow(new Date(u.date), { addSuffix: true })}</span> })} />
          </Panel>
        </div>
        <Panel title="Event team" action={user.manages && e.status === 'Open' && <Button size="sm" variant="outline" onClick={() => openTeamForm(e, a.title)}><Pencil />Change team</Button>}>
          {e.team.length ? <ul className="grid gap-3">{e.team.map((id) => <li key={id}><Member id={id} /></li>)}</ul> : <p className="text-muted-foreground">Nobody is on the team yet.</p>}
          <div className="mt-5 border-t pt-5"><Facts columns={1} items={[['About', <span key="about" className="font-normal">{a.description}</span>]]} /></div>
        </Panel>
      </div>
    </>
  )
}

function Registrations({ e, a }: Props) {
  const { name } = useStudentLookup()
  const open = e.status === 'Open'
  const eventDay = daysUntil(a.date) <= 0
  return (
    <>
      {e.code ? (
        <CodePanel
          title="Event attendance is open" description="Members press Mark attendance in their login and enter this code with their college ID."
          code={e.code} present={countOf(a, 'Present')} total={a.participants.length} waiting={countOf(a, 'Pending')}
          onNewCode={() => startEventCode(e)} onEnd={() => endEventCode(e, a)}
        />
      ) : open && (
        <Panel title="Event attendance" description={eventDay ? `${countOf(a, 'Present')} of ${a.participants.length} present` : `You can start it on ${fmtDate(a.date)}.`}>
          <Button disabled={!eventDay || !a.participants.length} onClick={() => startEventCode(e)}><KeyRound />Start attendance</Button>
        </Panel>
      )}
      <Panel title="Registered members" description="Students register from the Activities page" action={open && <Button size="sm" variant="outline" onClick={() => openRegisterForm(e, a)}><Plus />Register member</Button>} flush>
        <DataTable
          rows={a.participants.map((p) => ({ ...p, id: p.studentId }))}
          search={(p) => name(p.studentId)}
          searchLabel="Search members"
          filters={[{ label: 'Attendance', options: ['Present', 'Absent', 'Pending'], match: (p, v) => p.attendance === v }]}
          empty={{ title: 'Nobody has registered yet' }}
          columns={[
            { header: 'Member', cell: (p) => <Member id={p.studentId} />, sort: (p) => name(p.studentId) },
            { header: 'Attendance', cell: (p) => <StatusBadge status={p.attendance} />, sort: (p) => p.attendance },
          ]}
          rowActions={open && eventDay ? (p) => (
            <>
              <Button size="sm" variant={p.attendance === 'Present' ? 'secondary' : 'outline'} aria-pressed={p.attendance === 'Present'} onClick={() => setAttendance(e, a, p.studentId, 'Present')}><Check />Present</Button>
              <Button size="sm" variant={p.attendance === 'Absent' ? 'secondary' : 'outline'} aria-pressed={p.attendance === 'Absent'} onClick={() => setAttendance(e, a, p.studentId, 'Absent')}><X />Absent</Button>
            </>
          ) : undefined}
        />
      </Panel>
    </>
  )
}

function Tasks({ e }: Props) {
  const { name } = useStudentLookup()
  const user = useCurrentUser()
  // Only the Faculty Advisor and HOD give and change tasks. A student sets the status of their own.
  const canChange = user.manages && e.status === 'Open'
  return (
    <Panel title="Event tasks" description="Given by the Faculty Advisor for this event. Also shown on the Tasks page" action={canChange && <Button size="sm" onClick={() => openEventTaskForm(e)}><Plus />Add task</Button>} flush>
      <DataTable
        rows={[...e.tasks].sort((x, y) => x.due.localeCompare(y.due))}
        empty={{ title: 'No event tasks yet', body: canChange ? 'Add what needs to be done, and who does it.' : 'The Faculty Advisor adds them here.' }}
        columns={[
          { header: 'Task', cell: (t) => <span className="block max-w-80 font-medium whitespace-normal">{t.title}</span>, sort: (t) => t.title },
          { header: 'Who', cell: (t) => <Member id={t.studentId} />, sort: (t) => name(t.studentId) },
          { header: 'Due', cell: (t) => <span className={isLate(t) ? 'text-destructive font-semibold whitespace-nowrap' : 'whitespace-nowrap'}>{fmtDate(t.due)}{isLate(t) && ', overdue'}</span>, sort: (t) => t.due },
          {
            header: 'Status', sort: (t) => STATUSES.indexOf(t.status),
            cell: (t) => canMoveTask(e, t, user) ? (
              <Select value={t.status} onValueChange={(v) => setTaskStatus(e, t.id, v as EventTask['status'])}>
                <SelectTrigger aria-label={`Status of ${t.title}`} className="h-8 w-34"><SelectValue /></SelectTrigger>
                <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            ) : <StatusBadge status={t.status} />,
          },
        ]}
        rowActions={canChange ? (t) => <RecordActions name={t.title} onEdit={() => openEventTaskForm(e, t)} onDelete={() => removeTask(e, t)} /> : undefined}
      />
    </Panel>
  )
}

function Updates({ e, a }: Props) {
  const user = useCurrentUser()
  const [body, setBody] = useState('')
  const open = e.status === 'Open'
  const post = async () => {
    if (await postUpdate(e, user, a.title, body.trim())) setBody('')
  }
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
      <Panel title="Updates" description="Seen only by the event team and the Faculty Advisor" className="lg:col-span-2" flush>
        {open && (
          <form className="grid justify-items-end gap-2 px-5 pb-5" onSubmit={(ev) => (ev.preventDefault(), post())}>
            <Textarea aria-label="Update for the team" placeholder="Tell the team what changed" rows={2} maxLength={1000} value={body} onChange={(ev) => setBody(ev.target.value)} />
            <Button type="submit" size="sm" disabled={!body.trim()}><Send />Post update</Button>
          </form>
        )}
        {e.updates.length ? (
          <ul className="divide-y border-t">{e.updates.map((u) => <li key={u.id} className="px-5 py-4"><p className="whitespace-pre-wrap break-words">{u.body}</p><p className="text-muted-foreground mt-1 text-[13px]">{u.by}, {formatDistanceToNow(new Date(u.date), { addSuffix: true })}</p></li>)}</ul>
        ) : <p className="text-muted-foreground px-5 pb-6">No updates yet.</p>}
      </Panel>
      <Panel title="Files" description="Plans, bills, photos and other event papers">
        {open ? <FileUpload files={e.files} onChange={(files) => setFiles(e, files)} /> : e.files.length ? <AttachedFiles files={e.files} /> : <p className="text-muted-foreground">No files.</p>}
      </Panel>
    </div>
  )
}
