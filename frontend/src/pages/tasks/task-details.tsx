import { Mail, Pencil, Trash2, Upload } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Facts, PageHeader, Panel } from '@/components/common/blocks'
import { openEmail } from '@/components/common/email-dialog'
import { AttachedFiles } from '@/components/common/file-upload'
import { Member } from '@/components/common/member'
import { removeRecord } from '@/components/common/record-actions'
import { StatusBadge } from '@/components/common/status-badge'
import { Button } from '@/components/ui/button'
import { fmtDate, relativeDay } from '@/lib/dates'
import { acceptTask, isOverdue, moveTask, openProofForm, openTaskForm, sendBackTask } from '@/lib/tasks'
import { NotFound } from '@/pages/not-found'
import { useCurrentUser, useDB } from '@/store/store'

export default function TaskDetails() {
  const { id } = useParams()
  const db = useDB()
  const { id: userId, manages, chats } = useCurrentUser()
  const navigate = useNavigate()
  const t = db.tasks.find((x) => x.id === id && (manages || x.studentId === userId))
  const sprint = db.sprints.find((s) => s.id === t?.sprintId)
  if (!t || !sprint) return <NotFound what="task" />
  const open = t.status === 'To do' || t.status === 'In progress'
  const template = t.status === 'Done' ? 'praise' : isOverdue(t) ? 'overdue' : t.remark ? 'changes' : 'due'
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader
        title={t.title}
        description={`${sprint.name}. Due ${fmtDate(t.due)}.`}
        badge={<StatusBadge status={isOverdue(t) ? 'Overdue' : t.status} />}
        actions={
          manages ? (
            <>
              {t.status === 'In review' && <><Button variant="outline" onClick={() => sendBackTask(t)}>Send back</Button><Button onClick={() => acceptTask(t)}>Accept</Button></>}
              <Button variant="outline" onClick={() => openEmail({ to: [t.studentId], template, recordId: t.id })}><Mail />Email</Button>
              <Button variant="outline" size="icon" aria-label="Edit task" onClick={() => openTaskForm(sprint, t)}><Pencil /></Button>
              <Button variant="outline" size="icon" aria-label="Delete task" onClick={() => removeRecord('tasks', t.id, t.title, () => navigate('/tasks'))}><Trash2 /></Button>
            </>
          ) : (
            <>
              {t.status === 'To do' && <Button variant="outline" onClick={() => moveTask(t, 'In progress', false)}>Start task</Button>}
              {open && <Button onClick={() => openProofForm(t)}><Upload />Upload proof</Button>}
            </>
          )
        }
      />
      {t.remark && t.status !== 'Done' && (
        <div className="bg-warning-soft rounded-md px-4 py-3">
          <p className="text-warning font-semibold">The Faculty Advisor asked for changes</p>
          <p className="mt-0.5">{t.remark}</p>
          {!manages && <Link to="/messages" className="text-primary mt-1 inline-block font-medium hover:underline">Reply in Messages</Link>}
        </div>
      )}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="grid grid-cols-1 gap-6 lg:col-span-2">
          <Panel title="What needs to be done"><p className="max-w-2xl text-base leading-relaxed whitespace-pre-wrap">{t.description}</p></Panel>
          <Panel title="Proof" description={`Needed: ${t.proofNeeded}`} action={!manages && t.status === 'In review' && <Button size="sm" variant="outline" onClick={() => openProofForm(t)}>Change proof</Button>}>
            {t.proof ? (
              <div className="grid gap-3">
                <p className="text-muted-foreground">Uploaded on {fmtDate(t.proof.date)}</p>
                {t.proof.note && <p className="max-w-2xl whitespace-pre-wrap">{t.proof.note}</p>}
                {t.proof.link && <a href={t.proof.link} target="_blank" rel="noopener noreferrer" className="text-primary font-medium break-all hover:underline">{t.proof.link}</a>}
                <AttachedFiles files={t.proof.files} />
              </div>
            ) : <p className="text-muted-foreground">No proof uploaded yet.</p>}
          </Panel>
        </div>
        <Panel title="Details">
          <Member id={t.studentId} />
          <div className="mt-5 border-t pt-5"><Facts columns={1} items={[['Due date', `${fmtDate(t.due)}, ${relativeDay(t.due).toLowerCase()}`], ['Priority', t.priority], ['Story points', String(t.points)], ...(t.doneOn ? [['Accepted on', fmtDate(t.doneOn)] as [string, string]] : [])]} /></div>
          {manages && chats && <Link to={`/messages/${t.studentId}?about=${encodeURIComponent(`/tasks/${t.id}`)}`} className="text-primary mt-5 inline-block font-medium hover:underline">Message about this task</Link>}
        </Panel>
      </div>
    </div>
  )
}
