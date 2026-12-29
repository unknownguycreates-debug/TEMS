import { ExternalLink, Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { PageHeader, Panel, RouteTabs, StatStrip } from '@/components/common/blocks'
import { DataTable } from '@/components/common/data-table'
import { AttachedFiles } from '@/components/common/file-upload'
import { RecordActions, removeRecord } from '@/components/common/record-actions'
import { StatusBadge } from '@/components/common/status-badge'
import { Button } from '@/components/ui/button'
import { fmtDate, isUpcoming, relativeDay } from '@/lib/dates'
import { useLiveRecords } from '@/lib/records'
import { isEligible } from '@/lib/eligibility'
import { isOpen, openOpportunityForm, openResourceForm, OPPORTUNITY_TYPES, RESOURCE_CATEGORIES } from '@/lib/opportunities'
import { useCurrentUser, useDB } from '@/store/store'
import type { Opportunity } from '@/types'

export default function Locker({ view = 'opportunities' }: { view?: 'opportunities' | 'resources' }) {
  const { manages, student: me } = useCurrentUser()
  const navigate = useNavigate()
  useLiveRecords()
  const add = () => openOpportunityForm({ suggestedBy: me?.id, onDone: (id) => navigate(`/locker/${id}`) })
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader
        title="Digital locker"
        description={manages ? 'Opportunities from IEEE and beyond, published to members once you verify them.' : 'Verified opportunities you can apply for, and resources for every member.'}
        actions={view === 'opportunities' ? <Button onClick={add}><Plus />{manages ? 'Add opportunity' : 'Suggest opportunity'}</Button> : manages && <Button onClick={() => openResourceForm()}><Plus />Add resource</Button>}
      />
      <RouteTabs label="Locker sections" tabs={[{ to: '/locker', label: 'Opportunities', end: true }, { to: '/locker/resources', label: 'Resources' }]} />
      {view === 'opportunities' ? <Opportunities /> : <Resources />}
    </div>
  )
}

function Opportunities() {
  const { opportunities } = useDB()
  const { manages, student: me } = useCurrentUser()
  const navigate = useNavigate()
  const mine = (o: Opportunity) => o.applicants.find((a) => a.studentId === me?.id)
  const statusFor = (o: Opportunity) => {
    if (manages) return o.status === 'Verified' && !isOpen(o) ? 'Closed' : o.status
    return mine(o)?.status ?? (o.status !== 'Verified' ? o.status : !isOpen(o) ? 'Closed' : me && isEligible(o, me) ? 'Open' : 'Not eligible')
  }
  const waiting = (o: Opportunity) => Number(o.status === 'To verify')
  const rows = opportunities
    .filter((o) => manages || o.status === 'Verified' || (o.status === 'Closed' && mine(o)) || o.suggestedBy === me?.id)
    .sort((a, b) => waiting(b) - waiting(a) || Number(isOpen(b)) - Number(isOpen(a)) || (a.deadline || '9999').localeCompare(b.deadline || '9999'))
  const open = rows.filter(isOpen)
  return (
    <>
      <StatStrip
        stats={
          manages
            ? [{ label: 'To verify', value: rows.filter(waiting).length }, { label: 'Open to members', value: open.length }, { label: 'Applications', value: rows.reduce((n, o) => n + o.applicants.length, 0) }, { label: 'Selected', value: rows.reduce((n, o) => n + o.applicants.filter((a) => a.status === 'Selected').length, 0) }]
            : [{ label: 'You can apply for', value: rows.filter((o) => statusFor(o) === 'Open').length }, { label: 'Applied', value: rows.filter(mine).length }, { label: 'Shortlisted or selected', value: rows.filter((o) => ['Shortlisted', 'Selected'].includes(mine(o)?.status ?? '')).length }]
        }
      />
      <Panel flush>
        <DataTable
          rows={rows}
          search={(o) => `${o.title} ${o.provider}`}
          searchLabel="Search opportunities"
          filters={[{ label: 'Type', options: OPPORTUNITY_TYPES, match: (o, v) => o.type === v }]}
          empty={{ title: 'No opportunities yet', body: manages ? 'Add a grant, scholarship or competition, then verify it.' : 'You get a message when one is published.' }}
          onRowClick={(o) => navigate(`/locker/${o.id}`)}
          columns={[
            { header: 'Opportunity', cell: (o) => <span className="block max-w-80 whitespace-normal"><span className="block font-medium">{o.title}</span><span className="text-muted-foreground text-xs">{o.provider}</span></span>, sort: (o) => o.title },
            { header: 'Type', cell: (o) => o.type, sort: (o) => o.type },
            { header: 'Amount or benefit', cell: (o) => <span className="block max-w-48 whitespace-normal">{o.amount || 'See details'}</span> },
            { header: 'Last date', cell: (o) => (o.deadline ? <span className="whitespace-nowrap">{fmtDate(o.deadline)}{isUpcoming(o.deadline) && <span className="text-muted-foreground block text-xs">{relativeDay(o.deadline)}</span>}</span> : 'No fixed date'), sort: (o) => o.deadline || '9999' },
            ...(manages ? [{ header: 'Applied', cell: (o: Opportunity) => o.applicants.length, sort: (o: Opportunity) => o.applicants.length, align: 'right' as const }] : []),
            { header: 'Status', cell: (o) => <StatusBadge status={statusFor(o)} />, sort: statusFor },
          ]}
        />
      </Panel>
    </>
  )
}

function Resources() {
  const { resources } = useDB()
  const { manages } = useCurrentUser()
  return (
    <Panel flush>
      <DataTable
        rows={[...resources].sort((a, b) => b.date.localeCompare(a.date))}
        search={(r) => `${r.title} ${r.description}`}
        searchLabel="Search resources"
        filters={[{ label: 'Type', options: RESOURCE_CATEGORIES, match: (r, v) => r.category === v }]}
        empty={{ title: 'No resources yet', body: 'Templates, guides and reports appear here.' }}
        columns={[
          { header: 'Resource', cell: (r) => <span className="block max-w-96 whitespace-normal"><span className="block font-medium">{r.title}</span><span className="text-muted-foreground text-[13px]">{r.description}</span></span>, sort: (r) => r.title },
          { header: 'Type', cell: (r) => r.category, sort: (r) => r.category },
          { header: 'Added', cell: (r) => fmtDate(r.date), sort: (r) => r.date },
          { header: 'Open', cell: (r) => <div className="grid max-w-72 gap-1.5">{r.link && <a href={r.link} target="_blank" rel="noopener noreferrer" className="text-primary inline-flex items-center gap-1.5 font-medium hover:underline"><ExternalLink className="size-4" aria-hidden />Open website</a>}<AttachedFiles files={r.files} /></div> },
        ]}
        rowActions={manages ? (r) => <RecordActions name={r.title} onEdit={() => openResourceForm(r)} onDelete={() => removeRecord('resources', r.id, r.title)} /> : undefined}
      />
    </Panel>
  )
}
