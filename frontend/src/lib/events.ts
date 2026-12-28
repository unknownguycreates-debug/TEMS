import { toast } from 'sonner'
import { confirmAction, openForm } from '@/components/common/dialogs'
import { newCode } from '@/lib/attendance'
import { fmtDate, isUpcoming, today } from '@/lib/dates'
import type { ReportData } from '@/lib/export'
import { inr, pct, plural, uid } from '@/lib/format'
import { planned, spent } from '@/lib/metrics'
import { studentOptions } from '@/lib/record-forms'
import { store, type CurrentUser } from '@/store/store'
import type { Activity, Attendance, Database, EventDashboard, EventReport, EventTask } from '@/types'

/** The Faculty Advisor always. A chosen member only while the event is open. */
export const canEnter = (e: EventDashboard, user: Pick<CurrentUser, 'id' | 'manages'>) => user.manages || (e.status === 'Open' && e.team.includes(user.id))
export const eventsFor = (db: Database, user: Pick<CurrentUser, 'id' | 'manages'>) =>
  db.events.flatMap((event) => {
    const activity = canEnter(event, user) && db.activities.find((a) => a.id === event.activityId)
    return activity ? [{ id: event.id, event, activity }] : []
  }).sort((a, b) => a.activity.date.localeCompare(b.activity.date))
export const countOf = (a: Activity, status: Attendance) => a.participants.filter((p) => p.attendance === status).length

const change = (e: EventDashboard, next: (x: EventDashboard) => Partial<EventDashboard>) => store.update('events', e.id, next)
const tell = (ids: string[], title: string, body: string, link: string) => ids.forEach((audience) => store.notify({ title, body, audience, link }))

const teamField = () => ({ name: 'team', label: 'Members who can open it', type: 'checks' as const, options: studentOptions(), optional: true })

export function openEventForm({ activityId, onDone }: { activityId?: string; onDone: (id: string) => void }) {
  const { activities, events } = store.get()
  const free = activities.filter((a) => a.status === 'Approved' && !events.some((e) => e.activityId === a.id))
  if (!free.length) return toast.error('Every approved activity already has a dashboard. Add or approve an activity first.')
  const first = free.find((a) => a.id === activityId) ?? free[0]
  openForm({
    title: 'Create event dashboard', submitLabel: 'Create dashboard',
    description: 'The members you choose see it in their menu with their normal login. Nobody else does.',
    values: { activityId: first.id, team: first.conductedBy },
    fields: [
      { name: 'activityId', label: 'Event', type: 'select', options: free.map((a) => ({ value: a.id, label: `${a.title}, ${fmtDate(a.date)}` })) },
      teamField(),
    ],
    onSubmit: ({ activityId: id, team }) => {
      const title = activities.find((a) => a.id === id)!.title
      const created = store.add('events', { activityId: id, team, status: 'Open', code: '', tasks: [], updates: [], files: [] })
      tell(team, 'You are on an event team', `You can now open the dashboard of ${title}.`, `/events/${created.id}`)
      toast.success('Event dashboard created')
      onDone(created.id)
    },
  })
}

export const openTeamForm = (e: EventDashboard, title: string) =>
  openForm({
    title: 'Change the event team', submitLabel: 'Save team', values: { team: e.team },
    description: 'Members you remove can no longer open the dashboard.',
    fields: [teamField()],
    onSubmit: ({ team }) => {
      change(e, () => ({ team }))
      tell((team as string[]).filter((id) => !e.team.includes(id)), 'You are on an event team', `You can now open the dashboard of ${title}.`, `/events/${e.id}`)
      toast.success('Team saved')
    },
  })

export function openEventTaskForm(e: EventDashboard, t?: EventTask) {
  const team = studentOptions().filter((s) => e.team.includes(s.value) || s.value === t?.studentId)
  if (!team.length) return toast.error('Add members to the team first.')
  openForm({
    title: t ? 'Edit event task' : 'Add event task', submitLabel: t ? 'Save task' : 'Add task', values: t ?? { due: today(), studentId: team[0].value },
    fields: [
      { name: 'title', label: 'What needs to be done' },
      { name: 'studentId', label: 'Who does it', type: 'select', options: team, half: true },
      { name: 'due', label: 'Due date', type: 'date', half: true },
    ],
    onSubmit: (v) => {
      const row = v as Pick<EventTask, 'title' | 'studentId' | 'due'>
      change(e, (x) => ({ tasks: t ? x.tasks.map((y) => (y.id === t.id ? { ...y, ...row } : y)) : [...x.tasks, { ...row, id: uid('et'), status: 'To do' }] }))
      if (row.studentId !== t?.studentId) tell([row.studentId], 'New event task for you', `${row.title}. Due ${fmtDate(row.due)}.`, `/events/${e.id}/tasks`)
      toast.success(t ? 'Task saved' : 'Task added')
    },
  })
}
export const setTaskStatus = (e: EventDashboard, id: string, status: EventTask['status']) => change(e, (x) => ({ tasks: x.tasks.map((t) => (t.id === id ? { ...t, status } : t)) }))
export const removeTask = (e: EventDashboard, id: string) => change(e, (x) => ({ tasks: x.tasks.filter((t) => t.id !== id) }))

export function postUpdate(e: EventDashboard, user: CurrentUser, title: string, body: string) {
  change(e, (x) => ({ updates: [{ id: uid('eu'), by: user.name, body, date: new Date().toISOString() }, ...x.updates] }))
  tell(e.team.filter((id) => id !== user.id), `Update on ${title}`, body, `/events/${e.id}/updates`)
  if (!user.manages) tell(['faculty'], `Update on ${title}`, body, `/events/${e.id}/updates`)
}
export const setFiles = (e: EventDashboard, files: EventDashboard['files']) => change(e, () => ({ files }))

/** Starts event attendance, or replaces the code of a running session. */
export const startEventCode = (e: EventDashboard) => change(e, () => ({ code: newCode() }))
const markRestAbsent = (a: Activity) => store.update('activities', a.id, (x) => ({ participants: x.participants.map((p) => (p.attendance === 'Pending' ? { ...p, attendance: 'Absent' } : p)) }))
export function endEventCode(e: EventDashboard, a: Activity) {
  change(e, () => ({ code: '' }))
  markRestAbsent(a)
}
export const setAttendance = (a: Activity, studentId: string, attendance: Attendance) =>
  store.update('activities', a.id, (x) => ({ participants: x.participants.map((p) => (p.studentId === studentId ? { ...p, attendance } : p)) }))
export const openRegisterForm = (a: Activity) =>
  openForm({
    title: 'Register a member', submitLabel: 'Register',
    fields: [{ name: 'studentId', label: 'Member', type: 'select', options: studentOptions().filter((s) => !a.participants.some((p) => p.studentId === s.value)) }],
    onSubmit: ({ studentId }) => (store.update('activities', a.id, (x) => ({ participants: [...x.participants, { studentId: String(studentId), attendance: 'Pending' as const }] })), toast.success('Member registered')),
  })

/** Everything the report needs is copied into it, so it stays complete after the dashboard is deleted. */
function buildReport(e: EventDashboard, a: Activity, { students }: Database): Omit<EventReport, 'id'> {
  const person = (id: string) => students.find((s) => s.id === id)
  const nameOf = (id: string) => person(id)?.name ?? 'Former member'
  return {
    activityId: a.id, title: a.title, category: a.category, date: a.date, venue: a.venue, seats: a.seats, closedOn: today(), team: e.team.map(nameOf),
    members: a.participants.map((p) => ({ name: nameOf(p.studentId), department: person(p.studentId)?.department ?? 'Not known', attendance: p.attendance })),
    tasks: e.tasks.map((t) => ({ title: t.title, by: nameOf(t.studentId), status: t.status })),
    updates: e.updates.length, files: e.files, planned: planned(a), spent: spent(a),
  }
}

/** An event can be closed from its own day onwards. */
export const canClose = (e: EventDashboard, a: Activity) => e.status === 'Open' && (a.date === today() || !isUpcoming(a.date))

export function closeEvent(e: EventDashboard, a: Activity, onDone: (reportId: string) => void) {
  const waiting = countOf(a, 'Pending')
  const open = e.tasks.filter((t) => t.status !== 'Done').length
  confirmAction({
    title: `Close ${a.title}?`, confirmLabel: 'Close and create report',
    body: [
      'The team loses access, the activity is marked as conducted, and the report is saved. This cannot be undone.',
      waiting ? `${plural(waiting, 'member')} without attendance will be marked absent.` : '',
      open ? `${plural(open, 'event task')} not finished yet.` : '',
      'Everyone present gets a certificate and a feedback form.',
    ].filter(Boolean).join(' '),
    onConfirm: () => {
      markRestAbsent(a)
      store.update('activities', a.id, { status: 'Completed' })
      const db = store.get()
      const done = db.activities.find((x) => x.id === a.id)!
      const report = store.add('eventReports', buildReport(e, done, db))
      change(e, () => ({ status: 'Closed', code: '' }))
      tell(done.participants.filter((p) => p.attendance === 'Present').map((p) => p.studentId), 'Your certificate is ready', `${a.title}. Download it and leave your feedback.`, `/activities/${a.id}`)
      toast.success('Event closed. The report is ready.')
      onDone(report.id)
    },
  })
}

export const turnoutOf = (r: EventReport) => pct(r.members.filter((m) => m.attendance === 'Present').length, r.members.length)

/** The same report for the PDF and CSV downloads. */
export function eventReportData(r: EventReport, feedback: Activity['feedback']): ReportData {
  const present = r.members.filter((m) => m.attendance === 'Present').length
  const average = feedback.length ? `${(feedback.reduce((n, f) => n + f.rating, 0) / feedback.length).toFixed(1)} out of 5` : 'None yet'
  return {
    id: 'event', title: `Event report: ${r.title}`, description: '', period: `${r.category}, ${fmtDate(r.date)}${r.venue ? `, ${r.venue}` : ''}`,
    summary: [
      ['Registered', `${r.members.length} of ${r.seats} seats`], ['Present', String(present)], ['Turnout', `${turnoutOf(r)}%`],
      ['Event tasks done', `${r.tasks.filter((t) => t.status === 'Done').length} of ${r.tasks.length}`], ['Spent', `${inr(r.spent)} of ${inr(r.planned)}`], ['Feedback', average],
      ['Event team', r.team.join(', ') || 'None'],
    ],
    columns: ['Member', 'Department', 'Attendance'],
    rows: r.members.map((m) => [m.name, m.department, m.attendance]),
  }
}
