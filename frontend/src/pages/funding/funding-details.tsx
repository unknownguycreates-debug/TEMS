import { ExternalLink, Pencil, Plus } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Facts, Meter, PageHeader, Panel } from '@/components/common/blocks'
import { AttachedFiles } from '@/components/common/file-upload'
import { DataTable } from '@/components/common/data-table'
import { Member } from '@/components/common/member'
import { RecordActions } from '@/components/common/record-actions'
import { StatusBadge } from '@/components/common/status-badge'
import { Button } from '@/components/ui/button'
import { BACKEND } from '@/lib/api'
import { fmtDate, relativeDay } from '@/lib/dates'
import { inr, pct } from '@/lib/format'
import { isFundingOpen, used } from '@/lib/metrics'
import { openFundingForm, openReceiptFilesForm, openReceiptForm, openSpendingForm } from '@/lib/record-forms'
import { act } from '@/lib/records'
import { NotFound } from '@/pages/not-found'
import { store, useCurrentUser, useDB } from '@/store/store'
import type { Funding, FundingStatus } from '@/types'

function setStatus(f: Funding, status: FundingStatus) {
  if (BACKEND) return void act('PUT', `/funding/${f.id}/status`, `Marked as ${status.toLowerCase()}`, { status })
  store.update('funding', f.id, { status })
  if (status === 'Applied') store.notify({ title: 'Funding applied for', body: f.title, audience: 'faculty', link: `/funding/${f.id}` })
  toast.success(`Marked as ${status.toLowerCase()}`)
}

export default function FundingDetails() {
  const { id } = useParams()
  const user = useCurrentUser()
  const f = useDB().funding.find((x) => x.id === id)
  if (!f) return <NotFound what="funding record" />
  if (!user.manages) return <StudentView f={f} />
  const decide = f.status === 'Applied'
  const funded = f.status === 'Approved' || f.status === 'Closed'
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader
        title={f.title}
        description={`${f.type} from ${f.provider}`}
        badge={<StatusBadge status={f.status} />}
        actions={
          <>
            {f.status === 'Open' && <Button onClick={() => setStatus(f, 'Applied')}>Mark as applied</Button>}
            {decide && <><Button variant="outline" onClick={() => setStatus(f, 'Rejected')}>Mark rejected</Button><Button onClick={() => setStatus(f, 'Approved')}>Mark approved</Button></>}
            {f.status === 'Approved' && f.received > 0 && <Button variant="outline" onClick={() => setStatus(f, 'Closed')}>Close account</Button>}
            <Button variant="outline" size="icon" aria-label="Edit funding" onClick={() => openFundingForm(f)}><Pencil /></Button>
          </>
        }
      />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <Panel title="Money received and used" description={f.received ? `${inr(used(f))} of ${inr(f.received)} used` : undefined} className="lg:col-span-2" action={f.status === 'Approved' && <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => openReceiptForm(f)}>Record money received</Button><Button size="sm" disabled={!f.received} onClick={() => openSpendingForm(f)}><Plus />Add spending</Button></div>} flush>
          {!!f.files?.length && <div className="px-5 pb-4"><p className="text-muted-foreground mb-1.5 text-[13px]">Payment confirmation</p><AttachedFiles files={f.files} /></div>}
          {funded ? (
            <DataTable
              rows={f.spending}
              empty={{ title: f.received ? 'No spending recorded' : 'No money received yet' }}
              columns={[
                { header: 'Spent on', cell: (s) => <span className="font-medium">{s.head}</span> },
                { header: 'Date', cell: (s) => fmtDate(s.date), sort: (s) => s.date },
                { header: 'Amount', cell: (s) => inr(s.amount), sort: (s) => s.amount, align: 'right' },
                { header: 'Receipts', cell: (s) => <div className="grid max-w-64 justify-items-start gap-1">{s.files?.length ? <AttachedFiles files={s.files} className="w-full" /> : <span className="text-warning text-[13px] font-medium">Receipt missing</span>}<Button size="sm" variant="ghost" aria-label={`${s.files?.length ? 'Change receipts' : 'Add receipt'} for ${s.head}`} onClick={() => openReceiptFilesForm(f, s)}>{s.files?.length ? 'Change' : 'Add receipt'}</Button></div> },
              ]}
              rowActions={f.status === 'Approved' ? (s) => <RecordActions name={s.head} onDelete={() => (BACKEND ? void act('DELETE', `/funding/${f.id}/spending/${s.id}`, `Deleted "${s.head}"`) : (store.update('funding', f.id, { spending: f.spending.filter((x) => x.id !== s.id) }), toast.success(`Deleted "${s.head}"`)))} /> : undefined}
              footer={f.received > 0 && <div className="border-t px-5 py-3"><Meter label="Fund used" value={pct(used(f), f.received)} /></div>}
            />
          ) : <p className="text-muted-foreground px-5 pb-6">{f.status === 'Rejected' ? 'This application was not approved.' : 'Tracking starts once the funding is approved.'}</p>}
        </Panel>
        <Panel title="Details">
          <Facts columns={1} items={[['Amount', inr(f.amount)], ['Eligibility', f.eligibility], ['Link to apply', f.link && <a key="link" className="text-primary break-all hover:underline" href={f.link} target="_blank" rel="noopener noreferrer">{f.link}</a>], ['Application deadline', `${fmtDate(f.deadline)} (${relativeDay(f.deadline).toLowerCase()})`]]} />
          <div className="mt-5 border-t pt-4"><p className="text-muted-foreground mb-2 text-[13px]">Handled by</p>{f.ownerId ? <Member id={f.ownerId} /> : <p className="font-medium">Not assigned</p>}</div>
        </Panel>
      </div>
    </div>
  )
}

/** What a student sees: who can apply, by when and where. The branch's own money is left out. */
function StudentView({ f }: { f: Funding }) {
  const open = isFundingOpen(f)
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title={f.title} description={`${f.type} from ${f.provider}`} badge={<StatusBadge status={open ? 'Open' : 'Closed'} />} />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <Panel title="Details" className="lg:col-span-2">
          <Facts items={[['Amount', inr(f.amount)], ['Application deadline', open ? `${fmtDate(f.deadline)} (${relativeDay(f.deadline).toLowerCase()})` : fmtDate(f.deadline)], ['Eligibility', f.eligibility]]} />
          {f.ownerId && <div className="mt-5 border-t pt-4"><p className="text-muted-foreground mb-2 text-[13px]">Handled by</p><Member id={f.ownerId} /></div>}
        </Panel>
        <Panel title="Apply">
          {!open ? <p className="text-muted-foreground">Applications are closed.</p>
            : f.link ? (
              <div className="grid gap-3">
                <p className="text-muted-foreground">Applications are taken on the official site.</p>
                <Button asChild><a href={f.link} target="_blank" rel="noopener noreferrer"><ExternalLink />Apply on the official site</a></Button>
              </div>
            ) : (
              <div className="grid gap-3">
                <p className="text-muted-foreground">No link has been added yet. Ask the Faculty Advisor how to apply.</p>
                <Button variant="outline" asChild><Link to={`/messages?about=${encodeURIComponent(`/funding/${f.id}`)}`}>Message the Faculty Advisor</Link></Button>
              </div>
            )}
        </Panel>
      </div>
    </div>
  )
}
