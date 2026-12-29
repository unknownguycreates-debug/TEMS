import { ArrowRightLeft, Mail, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { TrendLine } from '@/components/charts/charts'
import { EmptyState, Meter, PageHeader, Panel, RouteTabs, StatStrip } from '@/components/common/blocks'
import { DataTable } from '@/components/common/data-table'
import { confirmAction } from '@/components/common/dialogs'
import { openEmail } from '@/components/common/email-dialog'
import { Member } from '@/components/common/member'
import { EventTaskCards, TaskBoard } from '@/components/common/task-board'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { daysUntil, fmtDate, relativeDay, today } from '@/lib/dates'
import { EMAIL_TEMPLATES } from '@/lib/email-templates'
import { eventTasksFor, isLate } from '@/lib/events'
import { pct, plural } from '@/lib/format'
import { BACKEND } from '@/lib/api'
import { act, useLiveRecords } from '@/lib/records'
import { burndown, currentSprint, donePoints, emailPlan, isOverdue, openCarryOverForm, openSprintForm, openTaskForm, pointsOf } from '@/lib/tasks'
import { store, useCurrentUser, useDB, useStudentLookup } from '@/store/store'
import type { Sprint, Task } from '@/types'

type View = 'board' | 'progress' | 'emails'

export default function Tasks({ view = 'board' }: { view?: View }) {
  const db = useDB()
  const user = useCurrentUser()
  const { student: me, manages } = user
  useLiveRecords()
  const [picked, setPicked] = useState('')
  const sprint = db.sprints.find((s) => s.id === picked) ?? currentSprint(db.sprints)
  const title = me ? 'My tasks' : 'Tasks and sprints'
  // An event task is on the board of the sprint its due date falls in. The rest are listed apart, so none is hidden.
  const inSprint = (t: { due: string }, s: Sprint) => t.due >= s.start && t.due <= s.end
  const allEventTasks = eventTasksFor(db, user)
  const eventTasks = sprint ? allEventTasks.filter((t) => inSprint(t, sprint)) : []
  const outside = allEventTasks.filter((t) => !db.sprints.some((s) => inSprint(t, s)))
  const outsidePanel = view === 'board' && outside.length > 0 && (
    <Panel title="Event tasks" description={db.sprints.length ? 'Due on a date that no sprint covers' : 'From the event dashboards'}><EventTaskCards tasks={outside} /></Panel>
  )
  if (!sprint && outsidePanel)
    return (
      <div className="grid grid-cols-1 gap-6">
        <PageHeader title={title} description={me ? 'Your work for the events that are open now.' : 'Create a sprint to plan work other than events.'} actions={manages && <Button onClick={() => openSprintForm(undefined, setPicked)}><Plus />New sprint</Button>} />
        {outsidePanel}
      </div>
    )
  if (!sprint)
    return (
      <div className="grid grid-cols-1 gap-6">
        <PageHeader title={title} />
        <div className="bg-card rounded-lg border"><EmptyState title="No sprints yet" body={manages ? 'Create a sprint, then add tasks for students.' : 'Tasks from the Faculty Advisor appear here.'} action={manages && <Button onClick={() => openSprintForm(undefined, setPicked)}><Plus />New sprint</Button>} /></div>
      </div>
    )

  const tasks = db.tasks.filter((t) => t.sprintId === sprint.id && (!me || t.studentId === me.id))
  const left = daysUntil(sprint.end)
  const removeSprint = () =>
    confirmAction({
      title: `Delete ${sprint.name}?`, body: `This also deletes its ${plural(tasks.length, 'task')} and their proof.`, confirmLabel: 'Delete sprint', destructive: true,
      onConfirm: () => {
        if (BACKEND) return void act('DELETE', `/sprints/${sprint.id}`, 'Sprint deleted')
        tasks.forEach((t) => store.remove('tasks', t.id))
        store.remove('sprints', sprint.id)
        toast.success('Sprint deleted')
      },
    })
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title={title} description={me ? 'Move a card as you work. Upload proof to send it for review.' : 'Plan work in sprints, and accept it once the proof is right.'} actions={manages && <><Button variant="outline" onClick={() => openSprintForm(undefined, setPicked)}><Plus />New sprint</Button><Button onClick={() => openTaskForm(sprint)}><Plus />Add task</Button></>} />
      {manages && <RouteTabs label="Task views" tabs={[{ to: '/tasks', label: 'Board', end: true }, { to: '/tasks/progress', label: 'Student progress' }, { to: '/tasks/emails', label: 'Automatic emails' }]} />}
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-4 pt-1">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Select value={sprint.id} onValueChange={setPicked}>
                <SelectTrigger aria-label="Sprint" className="h-9 max-w-full font-semibold"><SelectValue /></SelectTrigger>
                <SelectContent>{[...db.sprints].sort((a, b) => b.start.localeCompare(a.start)).map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
              {manages && <><Button variant="ghost" size="icon-sm" aria-label="Edit sprint" onClick={() => openSprintForm(sprint)}><Pencil /></Button><Button variant="ghost" size="icon-sm" aria-label="Delete sprint" onClick={removeSprint}><Trash2 /></Button></>}
            </div>
            <p className="mt-3 max-w-2xl">{sprint.goal}</p>
            <p className="text-muted-foreground mt-1">{fmtDate(sprint.start)} to {fmtDate(sprint.end)}</p>
          </div>
          {manages && tasks.some((t) => t.status !== 'Done') && <Button variant="outline" size="sm" onClick={() => openCarryOverForm(sprint, tasks)}><ArrowRightLeft />Move unfinished</Button>}
        </div>
      </Panel>
      {view !== 'emails' && (
        <StatStrip
          stats={[
            { label: 'Points done', value: `${donePoints(tasks)} of ${pointsOf(tasks)}`, note: `${pct(donePoints(tasks), pointsOf(tasks))}% of the sprint` },
            sprint.start > today() ? { label: 'Starts', value: relativeDay(sprint.start) } : { label: 'Days left', value: Math.max(0, left), note: left < 0 ? 'Sprint has ended' : undefined },
            { label: 'In review', value: tasks.filter((t) => t.status === 'In review').length },
            { label: 'Overdue', value: tasks.filter(isOverdue).length + eventTasks.filter(isLate).length, note: eventTasks.some(isLate) ? `${eventTasks.filter(isLate).length} from events` : undefined },
          ]}
        />
      )}
      {view === 'board' && <TaskBoard tasks={tasks} eventTasks={eventTasks} />}
      {outsidePanel}
      {view === 'board' && manages && tasks.length > 0 && (
        <Panel title="Burndown" description="Story points left at the end of each day">
          <TrendLine data={burndown(sprint, tasks)} x="day" series={[{ key: 'left', label: 'Points left' }, { key: 'ideal', label: 'Steady pace', color: 'var(--chart-muted)' }]} label={`Burndown of ${sprint.name}`} />
        </Panel>
      )}
      {view === 'progress' && <Progress tasks={tasks} />}
      {view === 'emails' && <Emails tasks={tasks} sprint={sprint} />}
    </div>
  )
}

function Progress({ tasks }: { tasks: Task[] }) {
  const { name } = useStudentLookup()
  const navigate = useNavigate()
  const rows = [...new Set(tasks.map((t) => t.studentId))].map((id) => {
    const own = tasks.filter((t) => t.studentId === id)
    const count = (...statuses: string[]) => own.filter((t) => statuses.includes(t.status)).length
    return { id, total: own.length, open: count('To do', 'In progress'), review: count('In review'), done: count('Done'), late: own.filter(isOverdue), share: pct(donePoints(own), pointsOf(own)) }
  }).sort((a, b) => b.late.length - a.late.length || a.share - b.share)
  return (
    <Panel flush>
      <DataTable
        rows={rows}
        search={(r) => name(r.id)}
        searchLabel="Search students"
        filters={[{ label: 'Show', options: ['With overdue tasks', 'Waiting for review', 'All done'], match: (r, v) => (v === 'All done' ? r.done === r.total : v === 'Waiting for review' ? r.review > 0 : r.late.length > 0) }]}
        empty={{ title: 'No tasks in this sprint yet' }}
        onRowClick={(r) => navigate(`/members/${r.id}`)}
        columns={[
          { header: 'Student', cell: (r) => <Member id={r.id} />, sort: (r) => name(r.id) },
          { header: 'Open', cell: (r) => r.open, sort: (r) => r.open, align: 'right' },
          { header: 'In review', cell: (r) => r.review, sort: (r) => r.review, align: 'right' },
          { header: 'Done', cell: (r) => `${r.done} of ${r.total}`, sort: (r) => r.done, align: 'right' },
          { header: 'Overdue', cell: (r) => (r.late.length ? <span className="text-destructive font-semibold">{r.late.length}</span> : 0), sort: (r) => r.late.length, align: 'right' },
          { header: 'Points done', cell: (r) => <Meter label={`Points done by ${name(r.id)}`} value={r.share} className="w-36" />, sort: (r) => r.share },
        ]}
        rowActions={(r) => <Button size="sm" variant="outline" onClick={() => openEmail({ to: [r.id], template: r.late.length ? 'overdue' : 'due', recordId: (r.late[0] ?? tasks.find((t) => t.studentId === r.id))?.id })}><Mail />Email</Button>}
      />
    </Panel>
  )
}

function Emails({ tasks, sprint }: { tasks: Task[]; sprint: Sprint }) {
  const { name } = useStudentLookup()
  const rows = tasks.flatMap((t) => {
    const plan = emailPlan(t)
    return plan ? [{ ...t, plan }] : []
  }).sort((a, b) => a.plan.next.localeCompare(b.plan.next))
  const label = (id: string) => EMAIL_TEMPLATES.find((t) => t.id === id)?.label
  return (
    <>
      <p className="bg-warning-soft rounded-md px-4 py-3">{BACKEND ? 'The portal sends these by itself at 8 in the morning. You can also send one now.' : <><strong className="text-warning">Preview only.</strong> This demo does not send emails by itself. It shows who would get one, and when. You can send any of them now from your mail app.</>}</p>
      <Panel title={`Emails for ${sprint.name}`} description="One the day before the due date, one the day after, then every three days until proof arrives" flush>
        <DataTable
          rows={rows}
          empty={{ title: 'No emails are planned', body: 'Every task has proof or is done.' }}
          columns={[
            { header: 'Student', cell: (r) => <Member id={r.studentId} />, sort: (r) => name(r.studentId) },
            { header: 'Task', cell: (r) => <span className="block max-w-64 whitespace-normal"><span className="block font-medium">{r.title}</span><span className="text-muted-foreground text-xs">Due {fmtDate(r.due)}</span></span>, sort: (r) => r.title },
            { header: BACKEND ? 'Due to have gone out' : 'Would have gone out', cell: (r) => (r.plan.past.length ? plural(r.plan.past.length, 'email') : 'None'), sort: (r) => r.plan.past.length },
            { header: 'Next email', cell: (r) => <span><span className="block">{label(r.plan.nextTemplate)}</span><span className="text-muted-foreground text-xs">{fmtDate(r.plan.next)}, {relativeDay(r.plan.next).toLowerCase()}</span></span>, sort: (r) => r.plan.next },
          ]}
          rowActions={(r) => <Button size="sm" variant="outline" aria-label={`Preview email to ${name(r.studentId)}`} onClick={() => openEmail({ to: [r.studentId], template: r.plan.nextTemplate, recordId: r.id })}>Preview</Button>}
        />
      </Panel>
    </>
  )
}
