import { Check, Trash2, X } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader, Panel } from '@/components/common/blocks'
import { DataTable } from '@/components/common/data-table'
import { Member } from '@/components/common/member'
import { OpenSession } from '@/components/common/open-session'
import { removeRecord } from '@/components/common/record-actions'
import { StatusBadge } from '@/components/common/status-badge'
import { Button } from '@/components/ui/button'
import { presentIn, setStatus } from '@/lib/attendance'
import { fmtDate } from '@/lib/dates'
import { NotFound } from '@/pages/not-found'
import { useLiveRecords } from '@/lib/records'
import { useDB, useStudentLookup } from '@/store/store'

/** Everyone expected at one session. The Faculty Advisor can correct any entry. */
export default function SessionDetails() {
  const { id } = useParams()
  const s = useDB().sessions.find((x) => x.id === id)
  const { name } = useStudentLookup()
  const navigate = useNavigate()
  useLiveRecords()
  if (!s) return <NotFound what="attendance session" />
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title={s.title} description={`${fmtDate(s.date)}. ${presentIn(s)} of ${s.members.length} present.`} actions={<Button variant="outline" size="icon" aria-label="Delete session" onClick={() => removeRecord('sessions', s.id, s.title, () => navigate('/attendance'))}><Trash2 /></Button>} />
      {s.code && <OpenSession session={s} link={false} />}
      <Panel title="Members" flush>
        <DataTable
          rows={s.members.map((m) => ({ ...m, id: m.studentId }))}
          search={(m) => name(m.studentId)}
          searchLabel="Search members"
          filters={[{ label: 'Attendance', options: ['Present', 'Absent', 'Pending'], match: (m, v) => m.status === v }]}
          columns={[
            { header: 'Member', cell: (m) => <Member id={m.studentId} />, sort: (m) => name(m.studentId) },
            { header: 'Attendance', cell: (m) => <StatusBadge status={m.status} />, sort: (m) => m.status },
          ]}
          rowActions={(m) => (
            <>
              <Button size="sm" variant={m.status === 'Present' ? 'secondary' : 'outline'} aria-pressed={m.status === 'Present'} onClick={() => setStatus(s.id, m.studentId, 'Present')}><Check />Present</Button>
              <Button size="sm" variant={m.status === 'Absent' ? 'secondary' : 'outline'} aria-pressed={m.status === 'Absent'} onClick={() => setStatus(s.id, m.studentId, 'Absent')}><X />Absent</Button>
            </>
          )}
        />
      </Panel>
    </div>
  )
}
