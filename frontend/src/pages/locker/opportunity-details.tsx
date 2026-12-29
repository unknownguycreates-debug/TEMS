import { ExternalLink, FileSpreadsheet, Pencil, Trash2 } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Facts, PageHeader, Panel } from '@/components/common/blocks'
import { DataTable } from '@/components/common/data-table'
import { confirmAction } from '@/components/common/dialogs'
import { AttachedFiles } from '@/components/common/file-upload'
import { Member } from '@/components/common/member'
import { removeRecord } from '@/components/common/record-actions'
import { StatusBadge } from '@/components/common/status-badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { BACKEND } from '@/lib/api'
import { downloadApplicants } from '@/lib/applicants-excel'
import { answersOf, documentsOf } from '@/lib/applications'
import { act, useLiveRecords } from '@/lib/records'
import { fmtDate, relativeDay } from '@/lib/dates'
import { plural } from '@/lib/format'
import { eligibilityOf, isEligible } from '@/lib/eligibility'
import { APPLICANT_STATUSES, declineOpportunity, isOpen, openApplyForm, openOpportunityForm, recordOutsideApplication, setApplicantStatus, verifyOpportunity } from '@/lib/opportunities'
import { cn } from '@/lib/utils'
import { NotFound } from '@/pages/not-found'
import { store, useCurrentUser, useDB, useStudentLookup } from '@/store/store'
import type { Applicant, Opportunity, Student } from '@/types'

export default function OpportunityDetails() {
  const { id } = useParams()
  const db = useDB()
  const { student: me, manages } = useCurrentUser()
  const { name } = useStudentLookup()
  const navigate = useNavigate()
  useLiveRecords()
  const o = db.opportunities.find((x) => x.id === id)
  const applied = o?.applicants.some((a) => a.studentId === me?.id)
  if (!o || !(manages || o.status === 'Verified' || applied || o.suggestedBy === me?.id)) return <NotFound what="opportunity" />
  const close = () =>
    confirmAction({ title: `Close "${o.title}"?`, body: 'Members can no longer apply. The applicant list stays.', confirmLabel: 'Close', onConfirm: () => (BACKEND ? void act('PUT', `/opportunities/${o.id}/close`, 'Closed') : (store.update('opportunities', o.id, { status: 'Closed' }), toast.success('Closed'))) })
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader
        title={o.title}
        description={`${o.type} from ${o.provider}`}
        badge={<StatusBadge status={o.status === 'Verified' && !isOpen(o) ? 'Closed' : o.status} />}
        actions={
          manages && (
            <>
              {o.status === 'To verify' && <><Button variant="outline" onClick={() => declineOpportunity(o)}>Decline</Button><Button onClick={() => verifyOpportunity(o)}>Verify</Button></>}
              {o.status === 'Verified' && <Button variant="outline" onClick={close}>Close</Button>}
              <Button variant="outline" size="icon" aria-label="Edit opportunity" onClick={() => openOpportunityForm({ opportunity: o })}><Pencil /></Button>
              <Button variant="outline" size="icon" aria-label="Delete opportunity" onClick={() => removeRecord('opportunities', o.id, o.title, () => navigate('/locker'))}><Trash2 /></Button>
            </>
          )
        }
      />
      {o.status === 'Declined' && <div className="bg-warning-soft rounded-md px-4 py-3"><p className="text-warning font-semibold">Not published</p><p className="mt-0.5">{o.remark}</p></div>}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <Panel title="About" className="lg:col-span-2">
          <p className="max-w-2xl text-base leading-relaxed whitespace-pre-wrap">{o.description}</p>
          <a href={o.link} target="_blank" rel="noopener noreferrer" className="text-primary mt-4 inline-flex items-center gap-1.5 font-medium hover:underline"><ExternalLink className="size-4" aria-hidden />Official page</a>
        </Panel>
        <div className="grid grid-cols-1 gap-6">
          {me && <Apply o={o} me={me} />}
          <Panel title="Details">
            <Facts columns={1} items={[['Amount or benefit', o.amount || 'See the official page'], ['Last date to apply', o.deadline ? `${fmtDate(o.deadline)}, ${relativeDay(o.deadline).toLowerCase()}` : 'No fixed date'], ['Open to', eligibilityOf(o)], ['Documents', documentsOf(o)], ['Apply on', o.applyOn === 'Portal' ? 'This portal' : 'The official site'], ...(o.suggestedBy ? [['Suggested by', name(o.suggestedBy)] as [string, string]] : [])]} />
          </Panel>
        </div>
      </div>
      {manages && o.status !== 'To verify' && <Applicants o={o} />}
    </div>
  )
}

function Apply({ o, me }: { o: Opportunity; me: Student }) {
  const mine = o.applicants.find((a) => a.studentId === me.id)
  if (o.status === 'To verify' || o.status === 'Declined') return null
  if (mine)
    return (
      <Panel title="Your application" description={`Sent on ${fmtDate(mine.date)}`}>
        <StatusBadge status={mine.status} />
        <Answers of={mine} className="mt-3" />
        <AttachedFiles files={mine.files} className="mt-3" />
      </Panel>
    )
  return (
    <Panel title="Apply">
      {!isOpen(o) ? <p className="text-muted-foreground">Applications are closed.</p>
        : !isEligible(o, me) ? <p className="text-muted-foreground">You cannot apply for this one. It is open to: {eligibilityOf(o)}.</p>
          : o.applyOn === 'Portal' ? <Button className="w-full" onClick={() => openApplyForm(o, me.id)}>Apply now</Button>
            : (
              <div className="grid gap-2">
                <p className="text-muted-foreground mb-1">Applications are taken on the official site. After you apply, record it here with your receipt or a screenshot.</p>
                <Button asChild><a href={o.link} target="_blank" rel="noopener noreferrer"><ExternalLink />Apply on the official site</a></Button>
                <Button variant="outline" onClick={() => recordOutsideApplication(o, me.id)}>I have applied</Button>
              </div>
            )}
    </Panel>
  )
}

function Answers({ of, className }: { of: Applicant; className?: string }) {
  const answers = answersOf(of)
  if (!answers.length) return null
  return (
    <dl className={cn('grid gap-2', className)}>
      {answers.map((a) => <div key={a.question}><dt className="text-muted-foreground text-[13px]">{a.question}</dt><dd className="break-words whitespace-pre-wrap">{a.answer}</dd></div>)}
    </dl>
  )
}

function Applicants({ o }: { o: Opportunity }) {
  const db = useDB()
  const { name } = useStudentLookup()
  const download = () => downloadApplicants(o, db).then(() => toast.success('Excel file saved'), () => toast.error('The Excel file could not be created. Try again.'))
  return (
    <Panel title="Applicants" description={o.applicants.length ? `${plural(o.applicants.length, 'application')}. The Excel file always has the latest list.` : undefined} action={o.applicants.length > 0 && <Button size="sm" variant="outline" onClick={download}><FileSpreadsheet />Download Excel</Button>} flush>
      <DataTable
        rows={o.applicants.map((a) => ({ ...a, id: a.studentId }))}
        search={(a) => name(a.studentId)}
        searchLabel="Search applicants"
        filters={[{ label: 'Status', options: APPLICANT_STATUSES, match: (a, v) => a.status === v }]}
        empty={{ title: 'Nobody has applied yet' }}
        columns={[
          { header: 'Student', cell: (a) => <Member id={a.studentId} />, sort: (a) => name(a.studentId) },
          { header: 'Applied', cell: (a) => <span className="whitespace-nowrap">{fmtDate(a.date)}</span>, sort: (a) => a.date },
          { header: 'Answers', cell: (a) => (answersOf(a).length ? <Answers of={a} className="max-w-md whitespace-normal" /> : o.applyOn === 'Official site' ? 'Applied on the official site' : 'None') },
          { header: 'Documents', cell: (a) => (a.files.length ? <AttachedFiles files={a.files} className="max-w-60" /> : 'None') },
          {
            header: 'Status', sort: (a) => APPLICANT_STATUSES.indexOf(a.status),
            cell: (a) => (
              <Select value={a.status} onValueChange={(v) => setApplicantStatus(o, a.studentId, v as Applicant['status'])}>
                <SelectTrigger aria-label={`Status of ${name(a.studentId)}`} className="h-8 w-34"><SelectValue /></SelectTrigger>
                <SelectContent>{APPLICANT_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            ),
          },
        ]}
      />
    </Panel>
  )
}
