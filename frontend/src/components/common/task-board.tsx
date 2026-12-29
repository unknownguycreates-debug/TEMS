import { Paperclip, Pencil } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Person } from '@/components/common/blocks'
import { StatusBadge } from '@/components/common/status-badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { fmtShort, relativeDay } from '@/lib/dates'
import { canMoveTask, EVENT_TASK_STATUSES, isLate, setTaskStatus, type OpenEventTask } from '@/lib/events'
import { isOverdue, moveTask, openTaskForm, pointsOf, TASK_STATUSES } from '@/lib/tasks'
import { cn } from '@/lib/utils'
import { useCurrentUser, useDB, useStudentLookup } from '@/store/store'
import type { EventTask, Task, TaskStatus } from '@/types'

/** Event tasks need no proof, so they skip review. */
function moveEventTask(t: OpenEventTask, to: TaskStatus) {
  if (to === t.status) return
  if (to === 'In review') toast.error('An event task needs no review. Move it to Done.')
  else setTaskStatus(t.event, t.id, to as EventTask['status'])
}

/** Four columns. Cards move by dragging, or with the menu on each card. Tasks of open events are shown next to those of the sprint. */
export function TaskBoard({ tasks, eventTasks = [] }: { tasks: Task[]; eventTasks?: OpenEventTask[] }) {
  const { manages } = useCurrentUser()
  const [over, setOver] = useState<TaskStatus | null>(null)
  const drop = (id: string, to: TaskStatus) => {
    const task = tasks.find((t) => t.id === id)
    if (task) return moveTask(task, to, manages)
    const eventTask = eventTasks.find((t) => t.id === id)
    if (eventTask) moveEventTask(eventTask, to)
  }
  return (
    <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-4">
      {TASK_STATUSES.map((status) => {
        const cards = tasks.filter((t) => t.status === status).sort((a, b) => a.due.localeCompare(b.due))
        const eventCards = eventTasks.filter((t) => t.status === status).sort((a, b) => a.due.localeCompare(b.due))
        const total = cards.length + eventCards.length
        return (
          <section
            key={status}
            aria-label={status}
            onDragOver={(e) => (e.preventDefault(), setOver(status))}
            onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(null)}
            onDrop={(e) => (e.preventDefault(), setOver(null), drop(e.dataTransfer.getData('text/plain'), status))}
            className={cn('bg-muted rounded-lg p-3 transition-colors xl:min-h-80', over === status && 'bg-accent')}
          >
            <h2 className="flex items-baseline justify-between px-1 pb-2.5 font-semibold">{status}<span className="text-muted-foreground text-xs font-normal">{total} {total === 1 ? 'task' : 'tasks'}{tasks.length > 0 && `, ${pointsOf(cards)} points`}</span></h2>
            {total ? <ul className="grid gap-2.5">{eventCards.map((t) => <EventTaskCard key={t.id} task={t} />)}{cards.map((t) => <TaskCard key={t.id} task={t} />)}</ul> : <p className="text-muted-foreground px-1 py-3 text-[13px]">No tasks here.</p>}
          </section>
        )
      })}
    </div>
  )
}

/** Event tasks away from the board, where no column shows the status. */
export const EventTaskCards = ({ tasks }: { tasks: OpenEventTask[] }) => (
  <ul className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
    {[...tasks].sort((a, b) => a.due.localeCompare(b.due)).map((t) => <EventTaskCard key={t.id} task={t} showStatus />)}
  </ul>
)

function EventTaskCard({ task: t, showStatus }: { task: OpenEventTask; showStatus?: boolean }) {
  const user = useCurrentUser()
  const student = useStudentLookup().get(t.studentId)
  const late = isLate(t)
  const canMove = canMoveTask(t.event, t, user)
  return (
    <li draggable={canMove && !showStatus} onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)} className={cn('bg-card rounded-md border p-3.5', canMove && !showStatus && 'cursor-grab active:cursor-grabbing', late && 'border-destructive')}>
      <p className="bg-secondary text-secondary-foreground mb-2 w-fit max-w-full truncate rounded-sm px-2 py-0.5 text-xs font-medium">Event: {t.activity.title}</p>
      <Link to={`/events/${t.event.id}/tasks`} draggable={false} className="focus-visible:ring-ring block min-w-0 rounded-sm font-medium outline-none hover:underline focus-visible:ring-2">{t.title}</Link>
      <p className={cn('mt-1 text-[13px]', late ? 'text-destructive font-semibold' : 'text-muted-foreground')}>
        {t.status === 'Done' ? 'Done' : late ? `Overdue, was due ${fmtShort(t.due)}` : `Due ${fmtShort(t.due)}, ${relativeDay(t.due).toLowerCase()}`}
      </p>
      {user.manages && student && <div className="mt-2.5"><Person name={student.name} photo={student.photo} /></div>}
      {showStatus && <div className="mt-2.5"><StatusBadge status={t.status} /></div>}
      {canMove && (
        <div className="mt-3 flex justify-end">
          <Select value={t.status} onValueChange={(v) => moveEventTask(t, v as TaskStatus)}>
            <SelectTrigger size="sm" aria-label={`Move ${t.title}`} className="h-7 px-2 text-xs"><span className="sr-only"><SelectValue /></span>Move</SelectTrigger>
            <SelectContent align="end">{EVENT_TASK_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      )}
    </li>
  )
}

function TaskCard({ task: t }: { task: Task }) {
  const { manages } = useCurrentUser()
  const { get } = useStudentLookup()
  const sprint = useDB().sprints.find((s) => s.id === t.sprintId)
  const student = get(t.studentId)
  const late = isOverdue(t)
  return (
    <li draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)} className={cn('bg-card cursor-grab rounded-md border p-3.5 active:cursor-grabbing', late && 'border-destructive')}>
      <div className="flex items-start justify-between gap-2">
        <Link to={`/tasks/${t.id}`} draggable={false} className="focus-visible:ring-ring block min-w-0 rounded-sm font-medium outline-none hover:underline focus-visible:ring-2">{t.title}</Link>
        {manages && sprint && <Button variant="ghost" size="icon-sm" className="-mt-1.5 -mr-1.5 shrink-0" aria-label={`Edit ${t.title}`} onClick={() => openTaskForm(sprint, t)}><Pencil /></Button>}
      </div>
      <p className={cn('mt-1 text-[13px]', late ? 'text-destructive font-semibold' : 'text-muted-foreground')}>
        {t.status === 'Done' ? `Done ${fmtShort(t.doneOn)}` : late ? `Overdue, was due ${fmtShort(t.due)}` : `Due ${fmtShort(t.due)}, ${relativeDay(t.due).toLowerCase()}`}
      </p>
      {manages && student && <div className="mt-2.5"><Person name={student.name} photo={student.photo} /></div>}
      {t.remark && t.status !== 'Done' && <p className="bg-warning-soft text-warning mt-2.5 rounded-sm px-2 py-1 text-[13px]">Sent back: {t.remark}</p>}
      <div className="text-muted-foreground mt-3 flex items-center justify-between gap-2 text-[13px]">
        <span className="flex items-center gap-2"><span>{t.priority} priority, {t.points} {t.points === 1 ? 'point' : 'points'}</span>{t.proof && <Paperclip className="size-3.5" aria-label="Has proof" />}</span>
        <Select value={t.status} onValueChange={(v) => moveTask(t, v as TaskStatus, manages)}>
          <SelectTrigger size="sm" aria-label={`Move ${t.title}`} className="text-foreground h-7 px-2 text-xs"><span className="sr-only"><SelectValue /></span>Move</SelectTrigger>
          <SelectContent align="end">{TASK_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
        </Select>
      </div>
    </li>
  )
}
