import { KeyRound, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Panel } from '@/components/common/blocks'
import { confirmAction } from '@/components/common/dialogs'
import { Button } from '@/components/ui/button'
import { endSession, startSession } from '@/lib/attendance'
import { fmtDate, fmtTime } from '@/lib/dates'
import { plural } from '@/lib/format'
import { present } from '@/lib/metrics'
import type { Activity } from '@/types'

/** The Faculty Advisor starts a session here and tells its code to the members in the room. */
export function AttendanceSession({ activity: a }: { activity: Activity }) {
  const list = <Button size="sm" variant="outline" asChild><Link to={`/activities/${a.id}`}>Open member list</Link></Button>
  const when = `${fmtDate(a.date)}, ${fmtTime(a.time)}. ${a.venue || 'Venue to be announced'}.`
  if (!a.attendanceCode)
    return (
      <Panel title={a.title} description={`${when} ${present(a)} of ${a.participants.length} present.`} action={list}>
        <Button disabled={!a.participants.length} onClick={() => startSession(a)}><KeyRound />Start attendance session</Button>
        {!a.participants.length && <p className="text-muted-foreground mt-2 text-[13px]">Register at least one member first.</p>}
      </Panel>
    )

  const waiting = a.participants.filter((p) => p.attendance === 'Pending').length
  const end = () =>
    confirmAction({
      title: 'End the attendance session?', confirmLabel: 'End session',
      body: `The code stops working.${waiting ? ` ${plural(waiting, 'member')} who did not mark their attendance will be marked absent.` : ''} You can still change anyone's attendance.`,
      onConfirm: () => (endSession(a), toast.success('Attendance session ended')),
    })
  return (
    <Panel title={a.title} description={when} action={list}>
      <p className="mb-4">The session is open. Tell members this code. They enter it on their Attendance page with their college ID.</p>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <p className="text-muted-foreground text-[13px]">Session code</p>
          <p className="text-4xl font-semibold tracking-[0.2em]">{a.attendanceCode}</p>
          <p className="mt-2 font-medium" aria-live="polite">{present(a)} of {a.participants.length} present</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => (startSession(a), toast.success('New code ready. The earlier one no longer works.'))}><RefreshCw />New code</Button>
          <Button size="sm" onClick={end}>End session</Button>
        </div>
      </div>
    </Panel>
  )
}
