import { Pencil, Plus } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Facts, Meter, PageHeader, Panel } from '@/components/common/blocks'
import { DataTable } from '@/components/common/data-table'
import { Member } from '@/components/common/member'
import { RecordActions } from '@/components/common/record-actions'
import { StatusBadge } from '@/components/common/status-badge'
import { Button } from '@/components/ui/button'
import { fmtDate, relativeDay } from '@/lib/dates'
import { inr, pct } from '@/lib/format'
import { used } from '@/lib/metrics'
import { openFundingForm, openReceiptForm, openSpendingForm } from '@/lib/record-forms'
import { NotFound } from '@/pages/not-found'
import { store, useCurrentUser, useDB } from '@/store/store'
import type { Funding, FundingStatus } from '@/types'

function setStatus(f: Funding, status: FundingStatus) {
  store.update('funding', f.id, { status })
  if (status === 'Applied') store.notify({ title: 'Funding applied for', body: f.title, audience: 'faculty', link: `/funding/${f.id}` })
  else if (f.ownerId) store.notify({ title: `Funding ${status.toLowerCase()}`, body: f.title, audience: f.ownerId, link: `/funding/${f.id}` })
  toast.success(`Marked as ${status.toLowerCase()}`)
}

export default function FundingDetails() {
  const { id } = useParams()
  const f = useDB().funding.find((x) => x.id === id)
  const user = useCurrentUser()
  if (!f) return <NotFound what="funding record" />
  const manage = user.can('funding')
  const decide = user.can('approve') && f.status === 'Applied'
  const funded = f.status === 'Approved' || f.status === 'Closed'
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader
        title={f.title}
        description={`${f.type} from ${f.provider}`}
        badge={<StatusBadge status={f.status} />}
        actions={
          <>
            {manage && f.status === 'Open' && <Button onClick={() => setStatus(f, 'Applied')}>Mark as applied</Button>}
            {decide && <><Button variant="outline" onClick={() => setStatus(f, 'Rejected')}>Mark rejected</Button><Button onClick={() => setStatus(f, 'Approved')}>Mark approved</Button></>}
            {manage && f.status === 'Approved' && f.received > 0 && <Button variant="outline" onClick={() => setStatus(f, 'Closed')}>Close account</Button>}
            {manage && <Button variant="outline" size="icon" aria-label="Edit funding" onClick={() => openFundingForm(f)}><Pencil /></Button>}
          </>
        }
      />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <Panel title="Money received and used" description={f.received ? `${inr(used(f))} of ${inr(f.received)} used` : undefined} className="lg:col-span-2" action={manage && f.status === 'Approved' && <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => openReceiptForm(f)}>Record receipt</Button><Button size="sm" disabled={!f.received} onClick={() => openSpendingForm(f)}><Plus />Add spending</Button></div>} flush>
          {funded ? (
            <DataTable
              rows={f.spending}
              empty={{ title: f.received ? 'No spending recorded' : 'No money received yet' }}
              columns={[
                { header: 'Spent on', cell: (s) => <span className="font-medium">{s.head}</span> },
                { header: 'Date', cell: (s) => fmtDate(s.date), sort: (s) => s.date },
                { header: 'Amount', cell: (s) => inr(s.amount), sort: (s) => s.amount, align: 'right' },
              ]}
              rowActions={manage && f.status === 'Approved' ? (s) => <RecordActions name={s.head} onDelete={() => (store.update('funding', f.id, { spending: f.spending.filter((x) => x.id !== s.id) }), toast.success(`Deleted "${s.head}"`))} /> : undefined}
              footer={f.received > 0 && <div className="border-t px-5 py-3"><Meter label="Fund used" value={pct(used(f), f.received)} /></div>}
            />
          ) : <p className="text-muted-foreground px-5 pb-6">{f.status === 'Rejected' ? 'This application was not approved.' : 'Tracking starts once the funding is approved.'}</p>}
        </Panel>
        <Panel title="Details">
          <Facts columns={1} items={[['Amount', inr(f.amount)], ['Eligibility', f.eligibility], ['Application deadline', `${fmtDate(f.deadline)} (${relativeDay(f.deadline).toLowerCase()})`]]} />
          <div className="mt-5 border-t pt-4"><p className="text-muted-foreground mb-2 text-[13px]">Handled by</p>{f.ownerId ? <Member id={f.ownerId} /> : <p className="font-medium">Not assigned</p>}</div>
        </Panel>
      </div>
    </div>
  )
}
