import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Facts, PageHeader, Panel } from '@/components/common/blocks'
import { AttendeePanel, FeedbackPanel } from '@/components/common/activity-feedback'
import { DataTable } from '@/components/common/data-table'
import { confirmAction, openForm } from '@/components/common/dialogs'
import { AttachedFiles } from '@/components/common/file-upload'
import { Member } from '@/components/common/member'
import { RecordActions, removeRecord } from '@/components/common/record-actions'
import { StatusBadge } from '@/components/common/status-badge'
import { Button } from '@/components/ui/button'
import { fmtDate, fmtTime, isUpcoming } from '@/lib/dates'
import { BACKEND } from '@/lib/api'
import { canEnter, openApproveForm, openEventForm } from '@/lib/events'
import { inr, plural } from '@/lib/format'
import { planned, spent } from '@/lib/metrics'
import { openActivityForm, openBudgetForm, openReminderForm, openReportForm, studentOptions } from '@/lib/record-forms'
import { act, change } from '@/lib/records'
import { NotFound } from '@/pages/not-found'
import { store, useCurrentUser, useDB, useStudentLookup, type CurrentUser } from '@/store/store'
import type { Activity } from '@/types'

const patch = (id: string, change: Partial<Activity> | ((a: Activity) => Partial<Activity>)) => store.update('activities', id, change)
const join = (a: Activity, studentId: string) => patch(a.id, (x) => ({ participants: [...x.participants, { studentId, attendance: 'Pending' }] }))

const sendBack = (a: Activity) =>
  openForm({
    title: 'Send back for changes', submitLabel: 'Send back', fields: [{ name: 'remark', label: 'What should change?', type: 'textarea' }],
    onSubmit: ({ remark }) => {
      if (BACKEND) return void act('PUT', `/activities/${a.id}/decision`, 'Sent back to the student', { approved: false, remark })
      patch(a.id, { status: 'Returned', remark })
      if (a.proposedBy) store.notify({ title: 'Proposal needs changes', body: `${a.title}. ${remark}`, audience: a.proposedBy, link: `/activities/${a.id}` })
      toast.success('Sent back to the student')
    },
  })

const complete = (a: Activity) =>
  confirmAction({
    title: 'Mark as conducted?', body: `${a.title} moves to conducted activities and counts on the profiles of ${plural(a.conductedBy.length, 'organiser')}.`, confirmLabel: 'Mark as conducted',
    onConfirm: () => (BACKEND ? void act('PUT', `/activities/${a.id}/complete`, 'Marked as conducted') : (patch(a.id, { status: 'Completed' }), toast.success('Marked as conducted'))),
  })

export default function ActivityDetails() {
  const { id } = useParams()
  const db = useDB()
  const a = db.activities.find((x) => x.id === id)
  const user = useCurrentUser()
  const navigate = useNavigate()
  const { name } = useStudentLookup()
  if (!a) return <NotFound what="activity" />
  const manage = user.manages
  const anyDashboard = db.events.find((e) => e.activityId === a.id)
  const dashboard = anyDashboard && canEnter(anyDashboard, user) ? anyDashboard : undefined
  const mine = a.participants.find((p) => p.studentId === user.id)
  const canJoin = user.student && a.status === 'Approved' && isUpcoming(a.date)
  const register = () => {
    if (a.participants.length >= a.seats) return toast.error('All seats are taken.')
    if (BACKEND) return void act('POST', `/activities/${a.id}/participants`, `You are registered for ${a.title}`, {})
    join(a, user.id)
    toast.success(`You are registered for ${a.title}`)
  }
  const cancel = () =>
    confirmAction({
      title: 'Cancel your registration?', body: 'Your seat goes to another member.', confirmLabel: 'Cancel registration', destructive: true,
      onConfirm: () => (BACKEND ? void act('DELETE', `/activities/${a.id}/participants/${user.id}`, 'Registration cancelled') : (patch(a.id, (x) => ({ participants: x.participants.filter((p) => p.studentId !== user.id) })), toast.success('Registration cancelled'))),
    })
  const canRemind = manage && a.status === 'Approved'
  const mayRevise = !!a.proposedBy && a.proposedBy === user.id && (a.status === 'Proposed' || a.status === 'Returned')
  const remove = () => removeRecord('activities', a.id, a.title, () => {
    if (anyDashboard) store.remove('events', anyDashboard.id)
    navigate('/activities')
  })
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader
        title={a.title}
        description={`${a.category}. ${fmtDate(a.date)}, ${fmtTime(a.time)}. ${a.venue || 'Venue to be announced'}.`}
        badge={<StatusBadge status={a.status === 'Completed' ? 'Conducted' : a.status} />}
        actions={
          <>
            {canJoin && mine?.attendance !== 'Present' && (mine ? <Button variant="outline" onClick={cancel}>Cancel registration</Button> : <Button onClick={register}>Register</Button>)}
            {manage && a.status === 'Proposed' && <>{a.proposedBy && user.chats && <Button variant="outline" asChild><Link to={`/messages/${a.proposedBy}?about=${encodeURIComponent(`/activities/${a.id}`)}`}>Message proposer</Link></Button>}<Button variant="outline" onClick={() => sendBack(a)}>Send back</Button><Button onClick={() => openApproveForm(a)}>Approve activity</Button></>}
            {mayRevise && <><Button variant="outline" onClick={remove}>Withdraw</Button><Button onClick={() => openActivityForm({ activity: a, proposedBy: user.id })}>{a.status === 'Returned' ? 'Edit and resubmit' : 'Edit proposal'}</Button></>}
            {dashboard && <Button asChild><Link to={`/events/${dashboard.id}`}>Open event dashboard</Link></Button>}
            {manage && a.status === 'Approved' && !anyDashboard && <Button variant="outline" onClick={() => openEventForm({ activityId: a.id, onDone: (e) => navigate(`/events/${e}`) })}>Create event dashboard</Button>}
            {manage && a.status === 'Approved' && !anyDashboard && !isUpcomingAfterToday(a.date) && <Button onClick={() => complete(a)}>Mark as conducted</Button>}
            {canRemind && <Button variant="outline" onClick={() => openReminderForm(user.name, undefined, { audience: `activity:${a.id}`, title: a.title, body: `${fmtDate(a.date)}, ${fmtTime(a.time)}. ${a.venue || 'Venue to be announced'}.` })}>Set reminder</Button>}
            {manage && <><Button variant="outline" size="icon" aria-label="Edit activity" onClick={() => openActivityForm({ activity: a })}><Pencil /></Button><Button variant="outline" size="icon" aria-label="Delete activity" onClick={remove}><Trash2 /></Button></>}
          </>
        }
      />
      {a.status === 'Returned' && <div className="bg-warning-soft rounded-md px-4 py-3"><p className="text-warning font-semibold">The Faculty Advisor asked for changes</p><p className="mt-0.5">{a.remark}</p></div>}
      {mine && <p className="bg-success-soft text-success rounded-md px-4 py-2.5 font-medium">{mine.attendance !== 'Pending' ? `Your attendance: ${mine.attendance}.` : a.status === 'Completed' ? 'You registered for this activity.' : 'You are registered for this activity.'}</p>}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="grid grid-cols-1 gap-6 lg:col-span-2">
          <Panel title="About this activity"><p className="max-w-2xl text-base leading-relaxed">{a.description}</p></Panel>
          {user.student && a.status === 'Completed' && mine?.attendance === 'Present' && <AttendeePanel activity={a} student={user.student} />}
          {a.status === 'Completed' && (
            <Panel title="Report" action={manage && <Button size="sm" variant="outline" onClick={() => openReportForm(a)}><Pencil />{a.report ? 'Edit report' : 'Write report'}</Button>}>
              {a.report ? <p className="max-w-2xl text-base leading-relaxed">{a.report}</p> : <p className="text-muted-foreground">The report has not been written yet.</p>}
              <AttachedFiles files={a.files} className="mt-4" />
            </Panel>
          )}
          {manage && a.status === 'Completed' && <FeedbackPanel activity={a} />}
          <Participants a={a} user={user} />
          {manage && <Budget a={a} />}
        </div>
        <Panel title="Conducted by">
          {a.conductedBy.length ? <ul className="grid gap-3">{a.conductedBy.map((id) => <li key={id}><Member id={id} /></li>)}</ul> : <p className="text-muted-foreground">Nobody is assigned yet.</p>}
          <div className="mt-5 border-t pt-5"><Facts columns={1} items={[['Date and time', `${fmtDate(a.date)}, ${fmtTime(a.time)}`], ['Venue', a.venue || 'To be announced'], ...(a.proposedBy ? [['Proposed by', name(a.proposedBy)] as [string, string]] : []), a.status === 'Completed' ? ['Registered', plural(a.participants.length, 'member')] : ['Seats', `${a.participants.length} of ${a.seats} taken`]]} /></div>
        </Panel>
      </div>
    </div>
  )
}

/** An activity can be marked as conducted from its own day onwards. */
const isUpcomingAfterToday = (iso: string) => isUpcoming(iso) && iso !== new Date().toLocaleDateString('en-CA')

function Participants({ a, user }: { a: Activity; user: CurrentUser }) {
  const { name } = useStudentLookup()
  const { events } = useDB()
  if (a.status === 'Proposed' || a.status === 'Returned') return null
  const manage = user.manages
  const taken = new Set(a.participants.map((p) => p.studentId))
  const add = () =>
    openForm({
      title: 'Register a member', submitLabel: 'Register', fields: [{ name: 'studentId', label: 'Member', type: 'select', options: studentOptions().filter((s) => !taken.has(s.value)) }],
      send: BACKEND ? ({ studentId }) => change('POST', `/activities/${a.id}/participants`, { studentId }) : undefined,
      onSubmit: ({ studentId }) => (BACKEND || join(a, studentId), toast.success('Member registered')),
    })
  return (
    <Panel title="Registered members" action={manage && <Button size="sm" variant="outline" onClick={add}><Plus />Register member</Button>} flush>
      <DataTable
        rows={a.participants.map((p) => ({ ...p, id: p.studentId }))}
        search={(p) => name(p.studentId)}
        searchLabel="Search members"
        empty={{ title: 'Nobody has registered yet' }}
        columns={[
          { header: 'Member', cell: (p) => <Member id={p.studentId} />, sort: (p) => name(p.studentId) },
          // While an event dashboard is open, attendance is taken there.
          ...(BACKEND && manage && !events.some((e) => e.activityId === a.id && e.status === 'Open') && (a.status === 'Completed' || !isUpcomingAfterToday(a.date)) ? [{ header: 'Attendance', cell: (p: (typeof a.participants)[number]) => <span className="flex gap-1">{(['Present', 'Absent'] as const).map((v) => <Button key={v} size="sm" variant={p.attendance === v ? 'default' : 'outline'} aria-pressed={p.attendance === v} onClick={() => act('PUT', `/activities/${a.id}/participants/${p.studentId}`, `Marked ${v.toLowerCase()}`, { attendance: v })}>{v}</Button>)}</span> }] : []),
        ]}
      />
    </Panel>
  )
}

function Budget({ a }: { a: Activity }) {
  return (
    <Panel title="Budget" description={a.budget.length ? `${inr(spent(a))} spent of ${inr(planned(a))} planned` : undefined} action={<Button size="sm" variant="outline" onClick={() => openBudgetForm(a)}><Plus />Add line</Button>} flush>
      <DataTable
        rows={a.budget}
        empty={{ title: 'No budget yet' }}
        columns={[
          { header: 'Spent on', cell: (b) => <span className="font-medium">{b.head}</span> },
          { header: 'Planned', cell: (b) => inr(b.planned), sort: (b) => b.planned, align: 'right' },
          { header: 'Actual', cell: (b) => (b.actual ? <span className={b.actual > b.planned ? 'text-destructive font-medium' : ''}>{inr(b.actual)}</span> : <span className="text-muted-foreground">Not spent</span>), sort: (b) => b.actual, align: 'right' },
          { header: 'Receipts', cell: (b) => (b.files?.length ? <AttachedFiles files={b.files} className="max-w-64" /> : <span className="text-muted-foreground">None</span>) },
        ]}
        rowActions={(b) => <RecordActions name={b.head} onEdit={() => openBudgetForm(a, b.id)} onDelete={() => (BACKEND ? void act('DELETE', `/activities/${a.id}/budget/${b.id}`, `Deleted "${b.head}"`) : (patch(a.id, { budget: a.budget.filter((x) => x.id !== b.id) }), toast.success(`Deleted "${b.head}"`)))} />}
      />
    </Panel>
  )
}
