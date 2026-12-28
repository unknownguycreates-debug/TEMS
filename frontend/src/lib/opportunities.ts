import { toast } from 'sonner'
import { confirmAction, openForm } from '@/components/common/dialogs'
import { DEPARTMENTS } from '@/lib/constants'
import { isUpcoming, today } from '@/lib/dates'
import { store } from '@/store/store'
import type { Applicant, Opportunity, Resource } from '@/types'

export const OPPORTUNITY_TYPES = ['Grant', 'Scholarship', 'Travel grant', 'Competition', 'Call for papers']
export const RESOURCE_CATEGORIES = ['Template', 'Guide', 'Report', 'Website']
export const APPLICANT_STATUSES: Applicant['status'][] = ['Applied', 'Shortlisted', 'Selected', 'Not selected']

export const isOpen = (o: Opportunity) => o.status === 'Verified' && (!o.deadline || isUpcoming(o.deadline))

const ANY_YEAR = 'All years'
/** Everything new waits for the Faculty Advisor to verify it, whoever adds it. */
export function openOpportunityForm({ opportunity: o, suggestedBy = '', onDone }: { opportunity?: Opportunity; suggestedBy?: string; onDone?: (id: string) => void }) {
  openForm({
    title: o ? 'Edit opportunity' : suggestedBy ? 'Suggest an opportunity' : 'Add opportunity',
    description: o ? undefined : suggestedBy ? 'Members see it after the Faculty Advisor has verified it.' : 'Members see it only after you verify it.',
    submitLabel: o ? 'Save opportunity' : suggestedBy ? 'Send for verification' : 'Add opportunity',
    values: o ? { ...o, minYear: o.minYear > 1 ? String(o.minYear) : ANY_YEAR } : { type: 'Grant', applyOn: 'Portal', minYear: ANY_YEAR },
    fields: [
      { name: 'title', label: 'Title' },
      { name: 'provider', label: 'Offered by', half: true },
      { name: 'type', label: 'Type', type: 'select', options: OPPORTUNITY_TYPES, half: true },
      { name: 'description', label: 'What it is', type: 'textarea' },
      { name: 'amount', label: 'Amount or benefit', half: true, optional: true },
      { name: 'deadline', label: 'Last date to apply', type: 'date', half: true, optional: true },
      { name: 'link', label: 'Official link', type: 'url' },
      { name: 'applyOn', label: 'Students apply on', type: 'select', options: [{ value: 'Portal', label: 'This portal' }, { value: 'Official site', label: 'The official site' }], half: true },
      { name: 'minYear', label: 'Open to', type: 'select', options: [ANY_YEAR, ...['2', '3', '4'].map((y) => ({ value: y, label: `Year ${y} and above` }))], half: true },
      { name: 'departments', label: 'Departments', type: 'checks', options: DEPARTMENTS, optional: true, hint: 'Leave empty for all departments' },
      { name: 'documents', label: 'Documents to attach', optional: true },
    ],
    onSubmit: (v) => {
      const row = { ...(v as Omit<Opportunity, 'id'>), minYear: v.minYear === ANY_YEAR ? 1 : Number(v.minYear) }
      if (o) {
        store.update('opportunities', o.id, row)
        toast.success('Opportunity saved')
        return
      }
      const created = store.add('opportunities', { ...row, status: 'To verify', suggestedBy, remark: '', applicants: [] })
      if (suggestedBy) store.notify({ title: 'Opportunity to verify', body: created.title, audience: 'faculty', link: `/locker/${created.id}` })
      toast.success(suggestedBy ? 'Sent to the Faculty Advisor' : 'Added. Verify it to show it to members.')
      onDone?.(created.id)
    },
  })
}

export const verifyOpportunity = (o: Opportunity) =>
  confirmAction({
    title: `Verify "${o.title}"?`, body: 'Check the official link, the last date and who can apply. Eligible members are then notified and can apply.', confirmLabel: 'Verify and publish',
    onConfirm: () => {
      store.update('opportunities', o.id, { status: 'Verified', remark: '' })
      store.notify({ title: 'New opportunity for you', body: `${o.title}, from ${o.provider}.`, audience: `opportunity:${o.id}`, link: `/locker/${o.id}` })
      toast.success('Verified. Eligible members can apply.')
    },
  })

export const declineOpportunity = (o: Opportunity) =>
  openForm({
    title: 'Decline this opportunity', submitLabel: 'Decline', fields: [{ name: 'remark', label: 'Why is it not suitable?', type: 'textarea' }],
    onSubmit: ({ remark }) => {
      store.update('opportunities', o.id, { status: 'Declined', remark })
      if (o.suggestedBy) store.notify({ title: 'Opportunity not published', body: `${o.title}. ${remark}`, audience: o.suggestedBy, link: `/locker/${o.id}` })
      toast.success('Declined')
    },
  })

const addApplicant = (o: Opportunity, studentId: string, statement: string, files: Applicant['files']) => {
  store.update('opportunities', o.id, (x) => ({ applicants: [...x.applicants.filter((a) => a.studentId !== studentId), { studentId, date: today(), statement, files, status: 'Applied' as const }] }))
  store.notify({ title: 'New application', body: `${store.get().students.find((s) => s.id === studentId)?.name} applied for ${o.title}.`, audience: 'faculty', link: `/locker/${o.id}` })
}

export const openApplyForm = (o: Opportunity, studentId: string) =>
  openForm({
    title: `Apply for ${o.title}`, description: 'Your name, college ID, department, year and contact details are added from your profile.', submitLabel: 'Send application',
    fields: [
      { name: 'statement', label: 'Why are you applying?', type: 'textarea' },
      { name: 'files', label: o.documents ? `Documents: ${o.documents}` : 'Documents', type: 'files', optional: !o.documents },
    ],
    onSubmit: ({ statement, files }) => (addApplicant(o, studentId, statement, files), toast.success('Application sent')),
  })

export const recordOutsideApplication = (o: Opportunity, studentId: string) =>
  confirmAction({
    title: 'Have you applied on the official site?', body: 'This tells the Faculty Advisor that you applied. It does not send an application.', confirmLabel: 'Yes, I applied',
    onConfirm: () => (addApplicant(o, studentId, '', []), toast.success('Recorded')),
  })

export function setApplicantStatus(o: Opportunity, studentId: string, status: Applicant['status']) {
  store.update('opportunities', o.id, (x) => ({ applicants: x.applicants.map((a) => (a.studentId === studentId ? { ...a, status } : a)) }))
  store.notify({ title: `Application: ${status.toLowerCase()}`, body: o.title, audience: studentId, link: `/locker/${o.id}` })
  toast.success(`Marked as ${status.toLowerCase()}. The student is notified.`)
}

export function openResourceForm(r?: Resource) {
  openForm({
    title: r ? 'Edit resource' : 'Add resource', submitLabel: r ? 'Save resource' : 'Add resource', values: r ?? { category: 'Guide' },
    fields: [
      { name: 'title', label: 'Title' },
      { name: 'category', label: 'Type', type: 'select', options: RESOURCE_CATEGORIES },
      { name: 'description', label: 'What it is for', type: 'textarea' },
      { name: 'link', label: 'Link', type: 'url', optional: true },
      { name: 'files', label: 'Files', type: 'files', optional: true },
    ],
    onSubmit: (v) => {
      if (r) store.update('resources', r.id, v)
      else store.add('resources', { ...(v as Omit<Resource, 'id'>), date: today() })
      toast.success(r ? 'Resource saved' : 'Added to the locker')
    },
  })
}
