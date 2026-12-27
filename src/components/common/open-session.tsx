import { RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Panel } from '@/components/common/blocks'
import { confirmAction } from '@/components/common/dialogs'
import { Button } from '@/components/ui/button'
import { endSession, presentIn, renewCode } from '@/lib/attendance'
import { fmtTime } from '@/lib/dates'
import { plural } from '@/lib/format'
import type { AttendanceSession } from '@/types'

const startTime = (iso: string) => fmtTime(new Date(iso).toTimeString().slice(0, 5))

/** A running session: the code to tell members, and how many are in. */
export function OpenSession({ session: s, link = true }: { session: AttendanceSession; link?: boolean }) {
  const waiting = s.members.filter((m) => m.status === 'Pending').length
  const end = () =>
    confirmAction({
      title: 'End the attendance session?', confirmLabel: 'End session',
      body: `The code stops working.${waiting ? ` ${plural(waiting, 'member')} who did not mark their attendance will be marked absent.` : ''} You can still change anyone's attendance.`,
      onConfirm: () => (endSession(s), toast.success('Attendance session ended')),
    })
  return (
    <Panel title={link ? s.title : 'Session is open'} description={`Started at ${startTime(s.startedAt)}. Members enter this code on their Attendance page with their college ID.`} action={link && <Button size="sm" variant="outline" asChild><Link to={`/attendance/${s.id}`}>Open member list</Link></Button>}>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <p className="text-muted-foreground text-[13px]">Session code</p>
          <p className="text-4xl font-semibold tracking-[0.2em]">{s.code}</p>
          <p className="mt-2 font-medium" aria-live="polite">{presentIn(s)} of {s.members.length} present</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => (renewCode(s), toast.success('New code ready. The earlier one no longer works.'))}><RefreshCw />New code</Button>
          <Button size="sm" onClick={end}>End session</Button>
        </div>
      </div>
    </Panel>
  )
}
