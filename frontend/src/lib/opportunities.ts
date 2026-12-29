import { toast } from 'sonner'
import { confirmAction, openForm, type FormValues } from '@/components/common/dialogs'
import { BACKEND } from '@/lib/api'
import { APPLICATION_NUMBER, documentsOf, formOf } from '@/lib/applications'
import { DEPARTMENTS } from '@/lib/constants'
import { fmtDate, isUpcoming, today } from '@/lib/dates'
import { eligibilityOf } from '@/lib/eligibility'
import { act, change, saveApplication, saveResource } from '@/lib/records'
import { store } from '@/store/store'
import type { Answer, Applicant, FileRef, Opportunity, Resource } from '@/types'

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
      { name: 'documents', label: 'Documents to attach', optional: true, hint: 'Leave empty to ask for the usual one, such as a proposal or a marksheet. Every application needs at least one file.' },
    ],
    send: BACKEND ? async (v) => {
      const body = { ...v, minYear: v.minYear === ANY_YEAR ? 1 : Number(v.minYear), deadline: v.deadline || null }
      if (o) await change('PUT', `/opportunities/${o.id}`, body)
      else v.id = (await change<{ id: string }>('POST', '/opportunities', body)).id
    } : undefined,
    onSubmit: (v) => {
      if (BACKEND) {
        if (o) return void toast.success('Opportunity saved')
        toast.success(suggestedBy ? 'Sent to the Faculty Advisor' : 'Added. Verify it to show it to members.')
        return onDone?.(v.id)
      }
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
    title: `Verify "${o.title}"?`, confirmLabel: 'Verify and publish',
    body: `Check the official link, the last date and who can apply. ${
      isPast(o) ? 'The last date has passed, so members are not told about it.'
        : BACKEND ? 'Every member is then emailed and gets a message in the portal. Only eligible members can apply.'
          : 'Every member then gets a message in the portal. This demo sends no email. Only eligible members can apply.'}`,
    onConfirm: () => {
      const done = isPast(o) ? 'Verified. The last date has passed, so nobody was told.' : BACKEND ? 'Verified. Every member is emailed and messaged.' : 'Verified. Every member has a message. This demo sends no email.'
      if (BACKEND) return void act('PUT', `/opportunities/${o.id}/decision`, done, { verified: true, remark: '' })
      store.update('opportunities', o.id, { status: 'Verified', remark: '' })
      if (!isPast(o)) tellMembers(o)
      toast.success(done)
    },
  })

const isPast = (o: Opportunity) => !!o.deadline && !isUpcoming(o.deadline)

/** For the demo. With the backend, the backend writes the same message and also emails it. */
const tellMembers = (o: Opportunity) => {
  const body = [
    `${o.title} from ${o.provider} is open.\n`, `Type: ${o.type}`, `Amount or benefit: ${o.amount || 'See the official page'}`, `Last date to apply: ${o.deadline ? fmtDate(o.deadline) : 'No fixed date'}`,
    `Who can apply: ${eligibilityOf(o)}`, `Apply on: ${o.applyOn === 'Portal' ? 'This portal' : 'The official site'}`,
  ].join('\n')
  const date = new Date().toISOString()
  store.get().students.forEach((s) => store.add('messages', { studentId: s.id, from: 'faculty', body, date, read: false, link: { label: o.title, to: `/locker/${o.id}` } }))
}

export const declineOpportunity = (o: Opportunity) =>
  openForm({
    title: 'Decline this opportunity', submitLabel: 'Decline', fields: [{ name: 'remark', label: 'Why is it not suitable?', type: 'textarea' }],
    send: BACKEND ? ({ remark }) => change('PUT', `/opportunities/${o.id}/decision`, { verified: false, remark }) : undefined,
    onSubmit: ({ remark }) => {
      if (BACKEND) return void toast.success('Declined')
      store.update('opportunities', o.id, { status: 'Declined', remark })
      if (o.suggestedBy) store.notify({ title: 'Opportunity not published', body: `${o.title}. ${remark}`, audience: o.suggestedBy, link: `/locker/${o.id}` })
      toast.success('Declined')
    },
  })

const addApplicant = (o: Opportunity, studentId: string, answers: Answer[], files: FileRef[]) => {
  store.update('opportunities', o.id, (x) => ({ applicants: [...x.applicants.filter((a) => a.studentId !== studentId), { studentId, date: today(), answers, files, status: 'Applied' as const }] }))
  store.notify({ title: 'New application', body: `${store.get().students.find((s) => s.id === studentId)?.name} applied for ${o.title}.`, audience: 'faculty', link: `/locker/${o.id}` })
}

export const openApplyForm = (o: Opportunity, studentId: string) => {
  const { questions } = formOf(o)
  const answers = (v: FormValues) => questions.map(({ question }, i) => ({ question, answer: String(v[`q${i}`]) }))
  openForm({
    title: `Apply for ${o.title}`, description: 'Your name, college ID, department, year and contact details are added from your profile.', submitLabel: 'Send application',
    fields: [
      ...questions.map(({ question, long, number, hint }, i) => ({ name: `q${i}`, label: question, type: long ? 'textarea' as const : number ? 'number' as const : 'text' as const, hint })),
      { name: 'files', label: `Documents: ${documentsOf(o)}`, type: 'files', hint: 'At least one file is needed' },
    ],
    send: BACKEND ? (v) => saveApplication(o.id, answers(v), v.files) : undefined,
    onSubmit: (v) => (BACKEND || addApplicant(o, studentId, answers(v), v.files), toast.success('Application sent')),
  })
}

export const recordOutsideApplication = (o: Opportunity, studentId: string) => {
  const answers = (v: FormValues) => (v.number ? [{ question: APPLICATION_NUMBER, answer: v.number as string }] : [])
  openForm({
    title: 'Record your application', description: 'This shows the Faculty Advisor that you applied on the official site. It does not send an application.', submitLabel: 'Save',
    fields: [
      { name: 'files', label: 'Proof that you applied', type: 'files', hint: 'A receipt or screenshot. At least one file is needed' },
      { name: 'number', label: APPLICATION_NUMBER, optional: true },
    ],
    send: BACKEND ? (v) => saveApplication(o.id, answers(v), v.files) : undefined,
    onSubmit: (v) => (BACKEND || addApplicant(o, studentId, answers(v), v.files), toast.success('Recorded')),
  })
}

export function setApplicantStatus(o: Opportunity, studentId: string, status: Applicant['status']) {
  if (BACKEND) return void act('PUT', `/opportunities/${o.id}/applications/${studentId}`, `Marked as ${status.toLowerCase()}`, { status })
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
    send: BACKEND ? (v) => saveResource(v, r?.id) : undefined,
    onSubmit: (v) => {
      if (BACKEND) return void toast.success(r ? 'Resource saved' : 'Added to the locker')
      if (r) store.update('resources', r.id, v)
      else store.add('resources', { ...(v as Omit<Resource, 'id'>), date: today() })
      toast.success(r ? 'Resource saved' : 'Added to the locker')
    },
  })
}
