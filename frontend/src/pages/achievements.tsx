import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PageHeader, Panel, StatStrip } from '@/components/common/blocks'
import { DataTable } from '@/components/common/data-table'
import { Member } from '@/components/common/member'
import { RecordActions, removeRecord } from '@/components/common/record-actions'
import { StatusBadge } from '@/components/common/status-badge'
import { VerifyActions } from '@/components/common/verify-actions'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ACHIEVEMENT_TYPES } from '@/lib/constants'
import { fmtDate, useAcademicYear } from '@/lib/dates'
import { openAchievementForm } from '@/lib/record-forms'
import { useCurrentUser, useDB, useStudentLookup } from '@/store/store'

export default function Achievements() {
  const { achievements } = useDB()
  const user = useCurrentUser()
  const navigate = useNavigate()
  const { name } = useStudentLookup()
  const { inYear, label } = useAcademicYear()
  const me = user.student
  const staff = user.manages
  const [view, setView] = useState(me ? 'mine' : 'all')
  const waitingFirst = (a: { status: string }) => (a.status === 'Archived' ? -1 : Number(staff && a.status === 'Pending'))
  const rows = achievements
    .filter((a) => (view === 'mine' ? a.studentId === me?.id : inYear(a.date) && (staff || a.status === 'Verified')))
    .sort((a, b) => waitingFirst(b) - waitingFirst(a) || b.date.localeCompare(a.date))
  const verified = achievements.filter((a) => a.status === 'Verified' && inYear(a.date))
  const count = (type: string) => verified.filter((a) => a.type === type).length
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Achievements" description={`Awards, papers, certificates and results earned by members in ${label}.`} actions={me && <Button onClick={() => openAchievementForm(me.id)}><Plus />Add achievement</Button>} />
      <StatStrip
        stats={[
          staff ? { label: 'Waiting for you', value: achievements.filter((a) => a.status === 'Pending' && inYear(a.date)).length } : { label: 'Verified', value: verified.length },
          { label: 'Awards', value: count('Award') }, { label: 'Competition results', value: count('Competition') }, { label: 'Publications', value: count('Research Publication') }, { label: 'Certificates', value: count('Certificate') },
        ]}
      />
      <Panel flush>
        {me && <div className="border-b px-5 py-3"><Tabs value={view} onValueChange={setView}><TabsList><TabsTrigger value="mine">My achievements</TabsTrigger><TabsTrigger value="all">All members</TabsTrigger></TabsList></Tabs></div>}
        <DataTable
          key={view}
          rows={rows}
          search={(a) => `${a.title} ${name(a.studentId)} ${a.issuer}`}
          searchLabel="Search achievements"
          filters={[
            { label: 'Type', options: ACHIEVEMENT_TYPES, match: (a, v) => a.type === v },
            ...(staff || view === 'mine' ? [{ label: 'Status', options: ['Pending', 'Verified', 'Rejected', 'Archived'], match: (a: (typeof rows)[number], v: string) => a.status === v }] : []),
          ]}
          empty={{ title: 'No achievements yet', body: view === 'mine' ? 'Add an award, paper, certificate or result with evidence.' : 'Verified achievements appear here.' }}
          onRowClick={view === 'all' ? (a) => navigate(`/members/${a.studentId}`) : undefined}
          columns={[
            ...(view === 'all' ? [{ header: 'Member', cell: (a: (typeof rows)[number]) => <Member id={a.studentId} />, sort: (a: (typeof rows)[number]) => name(a.studentId) }] : []),
            { header: 'Achievement', cell: (a) => <span className="block max-w-80 whitespace-normal"><span className="block font-medium">{a.title}</span><span className="text-muted-foreground text-xs">{a.issuer}</span></span>, sort: (a) => a.title },
            { header: 'Type', cell: (a) => a.type, sort: (a) => a.type },
            { header: 'Date', cell: (a) => <span className="whitespace-nowrap">{fmtDate(a.date)}</span>, sort: (a) => a.date },
            ...(staff || view === 'mine' ? [{ header: 'Status', cell: (a: (typeof rows)[number]) => <span><StatusBadge status={a.status} />{(a.status === 'Rejected' || a.status === 'Archived') && <span className="text-muted-foreground mt-1 block text-xs">{a.remark}</span>}</span>, sort: (a: (typeof rows)[number]) => a.status }] : []),
          ]}
          rowActions={
            staff ? (a) => <VerifyActions achievement={a} />
              : view === 'mine' ? (a) => (a.status === 'Archived' ? null : a.status === 'Verified' ? <Button size="sm" variant="ghost" asChild><Link to={`/messages?about=${encodeURIComponent(`/members/${a.studentId}#${a.id}`)}`}>Ask for a correction</Link></Button> : <RecordActions name={a.title} onEdit={() => openAchievementForm(a.studentId, a)} onDelete={() => removeRecord('achievements', a.id, a.title)} />)
                : undefined
          }
        />
      </Panel>
    </div>
  )
}
