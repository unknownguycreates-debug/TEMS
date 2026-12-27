import { Link } from 'react-router-dom'
import { CodePanel } from '@/components/common/code-panel'
import { Button } from '@/components/ui/button'
import { endSession, presentIn, renewCode } from '@/lib/attendance'
import { fmtTime } from '@/lib/dates'
import type { AttendanceSession } from '@/types'

const startTime = (iso: string) => fmtTime(new Date(iso).toTimeString().slice(0, 5))

export const OpenSession = ({ session: s, link = true }: { session: AttendanceSession; link?: boolean }) => (
  <CodePanel
    title={link ? s.title : 'Session is open'}
    description={`Started at ${startTime(s.startedAt)}. Members enter this code on their Attendance page with their college ID.`}
    code={s.code} present={presentIn(s)} total={s.members.length} waiting={s.members.filter((m) => m.status === 'Pending').length}
    onNewCode={() => renewCode(s)} onEnd={() => endSession(s)}
    action={link && <Button size="sm" variant="outline" asChild><Link to={`/attendance/${s.id}`}>Open member list</Link></Button>}
  />
)
