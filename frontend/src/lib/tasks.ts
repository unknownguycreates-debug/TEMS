import { addDays, eachDayOfInterval, format, parseISO } from 'date-fns'
import { toast } from 'sonner'
import { openForm } from '@/components/common/dialogs'
import { BACKEND } from '@/lib/api'
import { act, change, saveProof } from '@/lib/records'
import { daysUntil, fmtDate, fromToday, today, toISO } from '@/lib/dates'
import { plural, sum } from '@/lib/format'
import { studentOptions } from '@/lib/record-forms'
import { store } from '@/store/store'
import type { Sprint, Task, TaskStatus } from '@/types'

export const TASK_STATUSES: TaskStatus[] = ['To do', 'In progress', 'In review', 'Done']
const PRIORITIES = ['High', 'Medium', 'Low']
const POINTS = ['1', '2', '3', '5', '8', '13']

/** Work waiting for review is not late: the student has done their part. */
export const isOverdue = (t: Task) => (t.status === 'To do' || t.status === 'In progress') && daysUntil(t.due) < 0
export const pointsOf = (tasks: Task[]) => sum(tasks, (t) => t.points)
export const donePoints = (tasks: Task[]) => pointsOf(tasks.filter((t) => t.status === 'Done'))

/** The sprint running today, else the next one, else the latest. */
export function currentSprint(sprints: Sprint[]) {
  const ordered = [...sprints].sort((a, b) => a.start.localeCompare(b.start))
  return ordered.find((s) => s.start <= today() && s.end >= today()) ?? ordered.find((s) => s.start > today()) ?? ordered[ordered.length - 1]
}

/** Points left at the end of each day, against a steady pace. Days ahead have no value yet. */
export function burndown(sprint: Sprint, tasks: Task[]) {
  const total = pointsOf(tasks)
  const days = eachDayOfInterval({ start: parseISO(sprint.start), end: parseISO(sprint.end) })
  return days.map((d, i) => {
    const iso = toISO(d)
    return {
      day: format(d, 'd MMM'),
      ideal: Math.round((days.length > 1 ? total * (1 - i / (days.length - 1)) : 0) * 10) / 10,
      left: iso > today() ? undefined : total - pointsOf(tasks.filter((t) => t.status === 'Done' && t.doneOn <= iso)),
    }
  })
}

/** Task decisions are also posted in the student's chat, where they can reply. With the backend, chat waits for phase 4. */
const tellStudent = (t: Task, body: string) =>
  store.add('messages', { studentId: t.studentId, from: 'faculty', body, date: new Date().toISOString(), read: false, link: { label: t.title, to: `/tasks/${t.id}` } })

export function acceptTask(t: Task) {
  if (BACKEND) return void act('PUT', `/tasks/${t.id}/decision`, 'Accepted', { accepted: true, remark: '' })
  store.update('tasks', t.id, { status: 'Done', doneOn: today(), remark: '' })
  tellStudent(t, `I have accepted your work on "${t.title}". Well done.`)
  toast.success('Accepted. The student is told in Messages.')
}

export const sendBackTask = (t: Task) =>
  openForm({
    title: 'Send back for changes', description: BACKEND ? 'The student sees your reason on the task.' : 'Your reason is posted in the student\'s chat.', submitLabel: 'Send back',
    fields: [{ name: 'remark', label: 'What should change?', type: 'textarea' }],
    send: BACKEND ? ({ remark }) => change('PUT', `/tasks/${t.id}/decision`, { accepted: false, remark }) : undefined,
    onSubmit: ({ remark }) => {
      if (BACKEND) return void toast.success('Sent back')
      store.update('tasks', t.id, { status: 'In progress', remark })
      tellStudent(t, `"${t.title}" needs changes: ${remark}`)
      toast.success('Sent back. The reason is in the student\'s chat.')
    },
  })

export function openProofForm(t: Task, values = t.proof ?? undefined) {
  openForm({
    title: `Proof for ${t.title}`, description: `Needed: ${t.proofNeeded}`, submitLabel: 'Send for review', values,
    fields: [
      { name: 'files', label: 'Photos or documents', type: 'files', optional: true },
      { name: 'link', label: 'Link', type: 'url', optional: true },
      { name: 'note', label: 'Note for the Faculty Advisor', type: 'textarea', optional: true },
    ],
    send: BACKEND ? async ({ files, link, note }) => {
      if (files.length || link) await saveProof(t.id, files, link, note)
    } : undefined,
    onSubmit: ({ files, link, note }) => {
      const proof = { files, link, note, date: today() }
      if (!files.length && !link) {
        toast.error('Add at least one file or a link.')
        openProofForm(t, proof)
        return
      }
      if (BACKEND) return void toast.success('Sent for review')
      store.update('tasks', t.id, { status: 'In review', proof })
      store.notify({ title: 'Task ready for review', body: `${t.title}, by ${store.get().students.find((s) => s.id === t.studentId)?.name}.`, audience: 'faculty', link: `/tasks/${t.id}` })
      toast.success('Sent for review')
    },
  })
}

/** One set of rules for dragging a card and for the Move menu. Only the Faculty Advisor can finish a task. */
export function moveTask(t: Task, to: TaskStatus, manages: boolean) {
  if (to === t.status) return
  if (to === 'In review') {
    if (manages) toast.error('A task goes to review when the student uploads proof.')
    else if (t.status === 'Done') toast.error('This task is already accepted.')
    else openProofForm(t)
  } else if (to === 'Done') {
    if (!manages) toast.error('The Faculty Advisor marks a task as done after checking the proof.')
    else if (t.status !== 'In review') toast.error('There is no proof to accept yet.')
    else acceptTask(t)
  } else if (manages && t.status === 'In review') sendBackTask(t)
  else if (!manages && t.status === 'Done') toast.error('This task is already accepted.')
  else if (BACKEND) void act('PUT', `/tasks/${t.id}/status`, undefined, { status: to })
  else store.update('tasks', t.id, { status: to, doneOn: '' })
}

export function openSprintForm(s?: Sprint, onDone?: (id: string) => void) {
  openForm({
    title: s ? 'Edit sprint' : 'New sprint', submitLabel: s ? 'Save sprint' : 'Create sprint', values: s ?? { start: today(), end: fromToday(13) },
    fields: [
      { name: 'name', label: 'Sprint name' },
      { name: 'goal', label: 'Goal', type: 'textarea' },
      { name: 'start', label: 'Starts', type: 'date', half: true },
      { name: 'end', label: 'Ends', type: 'date', half: true },
    ],
    send: BACKEND ? async (v) => {
      if (s) await change('PUT', `/sprints/${s.id}`, v)
      else v.id = (await change<{ id: string }>('POST', '/sprints', v)).id
    } : undefined,
    onSubmit: (v) => {
      if (BACKEND) {
        if (!s) onDone?.(v.id)
        return void toast.success(s ? 'Sprint saved' : 'Sprint created')
      }
      const row = { ...(v as Omit<Sprint, 'id'>), end: v.end < v.start ? v.start : v.end }
      if (s) store.update('sprints', s.id, row)
      else onDone?.(store.add('sprints', row).id)
      toast.success(s ? 'Sprint saved' : 'Sprint created')
    },
  })
}

/** What an edit changed, in words the student can act on. */
const changesIn = (before: Task, after: Pick<Task, 'title' | 'description' | 'proofNeeded' | 'due' | 'priority' | 'points'>) =>
  [
    after.title !== before.title && `New name: ${after.title}`,
    after.due !== before.due && `New due date: ${fmtDate(after.due)}, earlier ${fmtDate(before.due)}`,
    after.description !== before.description && `What needs to be done: ${after.description}`,
    after.proofNeeded !== before.proofNeeded && `Proof needed: ${after.proofNeeded}`,
    after.priority !== before.priority && `Priority: ${after.priority}`,
    after.points !== before.points && `Story points: ${after.points}`,
  ].filter((x) => x !== false)

export function openTaskForm(sprint: Sprint, t?: Task) {
  openForm({
    title: t ? 'Edit task' : `New task in ${sprint.name}`,
    description: t ? (BACKEND ? undefined : 'The student is told in Messages what you changed.') : 'Choose more than one student to give each of them their own copy.',
    submitLabel: t ? 'Save task' : 'Assign task',
    values: t ? { ...t, points: String(t.points) } : { due: sprint.end, priority: 'Medium', points: '3', sprintId: sprint.id },
    fields: [
      { name: 'title', label: 'Task' },
      { name: 'description', label: 'What needs to be done', type: 'textarea' },
      { name: 'proofNeeded', label: 'Proof needed', hint: 'For example, a photo of the printed banner' },
      t ? { name: 'studentId', label: 'Student', type: 'select', options: studentOptions() } : { name: 'studentIds', label: 'Students', type: 'checks', options: studentOptions() },
      { name: 'due', label: 'Due date', type: 'date', half: true },
      { name: 'priority', label: 'Priority', type: 'select', options: PRIORITIES, half: true },
      { name: 'points', label: 'Story points', type: 'select', options: POINTS, half: true },
      ...(t ? [{ name: 'sprintId', label: 'Sprint', type: 'select' as const, options: store.get().sprints.map((s) => ({ value: s.id, label: s.name })), half: true }] : []),
    ],
    send: BACKEND ? ({ studentIds, ...v }) => (t
      ? change('PUT', `/tasks/${t.id}`, { ...v, points: Number(v.points) })
      : change('POST', '/tasks', { ...v, points: Number(v.points), sprintId: sprint.id, studentIds })) : undefined,
    onSubmit: ({ studentIds, ...v }) => {
      if (BACKEND) return void toast.success(t ? 'Task saved' : `Assigned to ${plural(studentIds.length, 'student')}`)
      const row = { ...(v as Omit<Task, 'id'>), points: Number(v.points) }
      const tell = (id: string, studentId: string) => store.notify({ title: 'New task for you', body: `${row.title}. Due ${fmtDate(row.due)}.`, audience: studentId, link: `/tasks/${id}` })
      if (t) {
        const reassigned = row.studentId !== t.studentId
        // A new student starts afresh, without the earlier student's proof.
        store.update('tasks', t.id, reassigned ? { ...row, status: 'To do', proof: null, remark: '', doneOn: '' } : row)
        const changes = changesIn(t, row)
        if (reassigned) {
          tell(t.id, row.studentId)
          store.notify({ title: 'Task given to another student', body: t.title, audience: t.studentId, link: '/tasks' })
        } else if (changes.length) tellStudent({ ...t, ...row }, `I have changed your task "${row.title}".\n${changes.join('\n')}`)
        toast.success(reassigned || changes.length ? 'Task saved. The student is told what changed.' : 'Task saved')
        return
      }
      for (const studentId of studentIds as string[]) {
        const created = store.add('tasks', { ...row, studentId, sprintId: sprint.id, status: 'To do', proof: null, remark: '', doneOn: '' })
        tell(created.id, studentId)
      }
      toast.success(`Assigned to ${plural(studentIds.length, 'student')}`)
    },
  })
}

/** Moves everything unfinished to another sprint. Dates already past move to the end of that sprint. */
export function openCarryOverForm(from: Sprint, tasks: Task[]) {
  const others = store.get().sprints.filter((s) => s.id !== from.id && s.end >= today())
  const left = tasks.filter((t) => t.status !== 'Done')
  if (!others.length) return toast.error('Create the next sprint first.')
  openForm({
    title: `Move ${plural(left.length, 'unfinished task')}`, submitLabel: 'Move tasks', values: { sprintId: others[0].id },
    fields: [{ name: 'sprintId', label: 'To sprint', type: 'select', options: others.map((s) => ({ value: s.id, label: s.name })) }],
    send: BACKEND ? async ({ sprintId }) => {
      const to = others.find((s) => s.id === sprintId)!
      for (const t of left) await change('PUT', `/tasks/${t.id}`, { ...t, sprintId, due: t.due < to.start ? to.end : t.due })
    } : undefined,
    onSubmit: ({ sprintId }) => {
      const to = others.find((s) => s.id === sprintId)!
      if (BACKEND) return void toast.success(`Moved to ${to.name}`)
      left.forEach((t) => store.update('tasks', t.id, { sprintId, due: t.due < to.start ? to.end : t.due }))
      toast.success(`Moved to ${to.name}`)
    },
  })
}

/** The automatic emails for one task: the day before it is due, the day after, then every three days until proof arrives. */
export function emailPlan(t: Task) {
  if (t.status === 'Done' || t.status === 'In review') return null
  const at = (n: number) => toISO(addDays(parseISO(t.due), n))
  const late = -daysUntil(t.due)
  const past = [...(late >= -1 ? [at(-1)] : []), ...Array.from({ length: late >= 1 ? Math.floor((late - 1) / 3) + 1 : 0 }, (_, i) => at(1 + i * 3))]
  const next = late < -1 ? at(-1) : late < 1 ? at(1) : at(1 + past.slice(1).length * 3)
  return { past, next, nextTemplate: late < -1 ? ('due' as const) : ('overdue' as const) }
}
