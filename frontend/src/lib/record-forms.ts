import { toast } from 'sonner'
import { openForm, type Field } from '@/components/common/dialogs'
import { openEmail } from '@/components/common/email-dialog'
import { upcomingEvents } from '@/lib/calendar-email'
import { saveMember, saveOwnDetails, savePosition } from '@/lib/account'
import { BACKEND } from '@/lib/api'
import { change, saveAchievement, saveActivity, saveDate, saveReport, saveWithFiles } from '@/lib/records'
import { ACADEMIC_KINDS, ACHIEVEMENT_TYPES, ACTIVITY_CATEGORIES, DEPARTMENTS, FUNDING_TYPES } from '@/lib/constants'
import { fmtDate, fromToday, today } from '@/lib/dates'
import { uid } from '@/lib/format'
import { recipientsOf, store } from '@/store/store'
import type { AcademicDate, Achievement, Activity, Funding, Reminder, Student } from '@/types'

/** Each form adds a record, or edits the record it is given. */

export const studentOptions = () => store.get().students.map((s) => ({ value: s.id, label: s.name }))
const nameOf = (id: string) => store.get().students.find((s) => s.id === id)?.name ?? ''

const PROFILE_FIELDS: Field[] = [
  { name: 'github', label: 'GitHub', type: 'profile', site: 'GitHub', half: true, optional: true, hint: 'Link or username' },
  { name: 'linkedin', label: 'LinkedIn', type: 'profile', site: 'LinkedIn', half: true, optional: true, hint: 'Link or username' },
]

export function openStudentForm(s?: Student) {
  openForm({
    title: s ? 'Edit member profile' : 'Add member',
    description: s ? undefined : BACKEND ? 'They get an email with a link to set their password.' : 'Add the photo from the profile page once the member is saved.',
    submitLabel: s ? 'Save profile' : 'Add member',
    values: s ? { ...s, year: String(s.year) } : { year: '1', department: DEPARTMENTS[0], joined: today() },
    fields: [
      { name: 'name', label: 'Full name', half: true },
      { name: 'enrollment', label: 'College ID', half: true },
      { name: 'department', label: 'Department', type: 'select', options: DEPARTMENTS, half: true },
      { name: 'year', label: 'Year of study', type: 'select', options: ['1', '2', '3', '4'], half: true },
      { name: 'email', label: 'College email', type: 'email', half: true },
      { name: 'phone', label: 'Phone', half: true, optional: true },
      { name: 'ieeeNo', label: 'IEEE member number', half: true, optional: true },
      { name: 'joined', label: 'Member since', type: 'date', half: true },
      ...PROFILE_FIELDS,
      { name: 'about', label: 'About', type: 'textarea', optional: true },
    ],
    send: BACKEND ? (v) => saveMember({ ...(v as Student), year: Number(v.year) }, s?.id) : undefined,
    onSubmit: (v) => {
      const row = { ...v, year: Number(v.year) }
      if (BACKEND) return void toast.success(s ? 'Profile saved' : `Member added. An invite is on its way to ${v.email}.`)
      if (s) store.update('students', s.id, row)
      else store.add('students', { ...(row as unknown as Omit<Student, 'id'>), photo: '' })
      toast.success(s ? 'Profile saved' : 'Member added')
    },
  })
}

type OwnDetails = Pick<Student, 'email' | 'phone' | 'about' | 'github' | 'linkedin'>
export const openOwnDetailsForm = (person: OwnDetails, save: (v: OwnDetails) => void, description?: string) =>
  openForm({
    title: 'Edit my details', description, submitLabel: 'Save details', values: person,
    fields: [
      { name: 'email', label: 'College email', type: 'email', half: true },
      { name: 'phone', label: 'Phone', half: true, optional: true },
      ...PROFILE_FIELDS,
      { name: 'about', label: 'About', type: 'textarea', optional: true },
    ],
    send: BACKEND ? (v) => saveOwnDetails(v as OwnDetails) : undefined,
    onSubmit: (v) => (BACKEND || save(v as OwnDetails), toast.success('Your details are saved')),
  })

/** Changes who holds a position and keeps the outgoing holder in its history. Pass an empty id to leave it vacant. */
const setHolder = (id: string, holderId: string, since: string) =>
  store.update('positions', id, (p) => ({
    holderId,
    since: holderId && since,
    history: p.holderId && p.holderId !== holderId ? [{ studentId: p.holderId, since: p.since, until: since }, ...p.history] : p.history,
  }))

/** Gives a member one position, or none. Whoever held it before moves to its history. */
export function openPositionForm(student: Student) {
  const { positions } = store.get()
  const held = positions.filter((p) => p.holderId === student.id)
  openForm({
    title: `Position of ${student.name}`, submitLabel: 'Save position', values: { positionId: held[0]?.id ?? 'none', since: today() },
    description: 'If someone else holds the position, this member replaces them.',
    fields: [
      { name: 'positionId', label: 'Position', type: 'select', options: [{ value: 'none', label: 'No position' }, ...positions.map((p) => ({ value: p.id, label: p.holderId && p.holderId !== student.id ? `${p.name}, now ${nameOf(p.holderId)}` : p.name }))] },
      { name: 'since', label: 'From', type: 'date', half: true },
    ],
    send: BACKEND ? (v) => savePosition(student.id, v.positionId === 'none' ? null : String(v.positionId), String(v.since)) : undefined,
    onSubmit: ({ positionId, since }) => {
      if (BACKEND) return void toast.success('Position saved')
      held.filter((p) => p.id !== positionId).forEach((p) => setHolder(p.id, '', since))
      const next = positions.find((p) => p.id === positionId)
      if (next && next.holderId !== student.id) {
        setHolder(next.id, student.id, since)
        store.notify({ title: `You are now ${next.name}`, body: next.summary, audience: student.id, link: '/profile' })
      }
      toast.success(next ? `${student.name} is ${next.name}` : `${student.name} holds no position`)
    },
  })
}

export function openAchievementForm(studentId: string, a?: Achievement) {
  openForm({
    title: a ? 'Edit achievement' : 'Add achievement',
    description: 'The Faculty Advisor checks the evidence before it shows on your public profile.',
    submitLabel: a ? 'Save and resubmit' : 'Submit for verification',
    values: a ?? { date: today(), type: 'Certificate' },
    fields: [
      { name: 'title', label: 'Title' },
      { name: 'type', label: 'Type', type: 'select', options: ACHIEVEMENT_TYPES, half: true },
      { name: 'date', label: 'Date', type: 'date', half: true },
      { name: 'issuer', label: 'Organiser, publisher or issuer' },
      { name: 'description', label: 'Details', type: 'textarea', optional: true },
      { name: 'evidence', label: 'Evidence', type: 'files', proof: true },
    ],
    send: BACKEND ? (v) => saveAchievement(v, a?.id) : undefined,
    onSubmit: (v) => {
      if (BACKEND) return void toast.success('Submitted for verification')
      if (a) store.update('achievements', a.id, { ...v, status: 'Pending', remark: '' })
      else store.add('achievements', { ...(v as Omit<Achievement, 'id'>), studentId, status: 'Pending', remark: '' })
      store.notify({ title: 'Achievement to verify', body: `${nameOf(studentId)} submitted "${v.title}".`, audience: 'faculty', link: '/achievements' })
      toast.success('Submitted for verification')
    },
  })
}

/** Activities added by the Faculty Advisor are approved at once. Those proposed by a member wait for approval. */
export function openActivityForm({ activity, proposedBy = '', onDone }: { activity?: Activity; proposedBy?: string; onDone?: (id: string) => void }) {
  const approved = !proposedBy
  const resubmit = activity?.status === 'Returned' && !approved
  const askApproval = (a: Activity) => store.notify({ title: resubmit ? 'Proposal resubmitted' : 'Activity to approve', body: `${a.title}, from ${nameOf(proposedBy)}.`, audience: 'faculty', link: `/activities/${a.id}` })
  openForm({
    title: activity ? 'Edit activity' : approved ? 'Add activity' : 'Propose activity',
    description: resubmit ? `Asked for: ${activity.remark}` : activity || approved ? undefined : 'The Faculty Advisor approves it before members can register.',
    submitLabel: resubmit ? 'Resubmit for approval' : activity ? 'Save activity' : approved ? 'Add activity' : 'Send for approval',
    values: activity ?? { date: fromToday(21), time: '10:00', seats: 60, conductedBy: proposedBy ? [proposedBy] : [] },
    fields: [
      { name: 'title', label: 'Activity title' },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'category', label: 'Category', type: 'select', options: ACTIVITY_CATEGORIES, half: true },
      { name: 'seats', label: 'Seats', type: 'number', half: true },
      { name: 'date', label: 'Date', type: 'date', half: true },
      { name: 'time', label: 'Start time', type: 'time', half: true },
      { name: 'venue', label: 'Venue', optional: true },
      { name: 'conductedBy', label: 'Conducted by', type: 'checks', options: studentOptions(), optional: true },
    ],
    send: BACKEND ? async (v) => void (v.id = await saveActivity(v, activity?.id)) : undefined,
    onSubmit: (v) => {
      if (BACKEND) {
        if (activity) return void toast.success(resubmit ? 'Sent for approval again' : 'Activity saved')
        toast.success(approved ? 'Activity added' : 'Sent for approval')
        onDone?.(v.id)
        return
      }
      if (activity) {
        store.update('activities', activity.id, { ...v, ...(resubmit && { status: 'Proposed', remark: '' }), ...(v.date !== activity.date && { reminderReadBy: [] }) })
        if (resubmit) askApproval({ ...activity, ...v })
        toast.success(resubmit ? 'Sent for approval again' : 'Activity saved')
        return
      }
      const created = store.add('activities', { ...(v as Omit<Activity, 'id'>), status: approved ? 'Approved' : 'Proposed', proposedBy, remark: '', participants: [], budget: [], report: '', files: [], feedback: [], reminderReadBy: [] })
      if (approved) store.notify({ title: 'New activity', body: `${created.title}, ${fmtDate(created.date)}. Registration is open.`, audience: 'student', link: `/activities/${created.id}` })
      else askApproval(created)
      toast.success(approved ? 'Activity added' : 'Sent for approval')
      onDone?.(created.id)
      if (approved) emailEvent(created.id)
    },
  })
}

export function openBudgetForm(a: Activity, lineId?: string) {
  const line = a.budget.find((b) => b.id === lineId)
  openForm({
    title: line ? 'Edit budget line' : 'Add budget line', submitLabel: line ? 'Save line' : 'Add line', values: line,
    fields: [
      { name: 'head', label: 'Spent on' },
      { name: 'planned', label: 'Planned in rupees', type: 'number', half: true },
      { name: 'actual', label: 'Actual in rupees', type: 'number', half: true, optional: true },
      { name: 'files', label: 'Bills and receipts', type: 'files', proof: true, optional: true },
    ],
    send: BACKEND ? ({ head, planned, actual, files }) => saveWithFiles(line ? 'PUT' : 'POST', `/activities/${a.id}/budget${line ? `/${line.id}` : ''}`, { head, planned, actual, files }) : undefined,
    onSubmit: ({ head, planned, actual, files }) => {
      if (BACKEND) return void toast.success('Budget updated')
      const next = { head, planned, actual, files }
      store.update('activities', a.id, (x) => ({ budget: line ? x.budget.map((b) => (b.id === line.id ? { ...b, ...next } : b)) : [...x.budget, { ...next, id: uid('b') }] }))
      toast.success('Budget updated')
    },
  })
}

export const openReportForm = (a: Activity) =>
  openForm({
    title: `Report for ${a.title}`, submitLabel: 'Save report', values: a,
    fields: [{ name: 'report', label: 'What happened', type: 'textarea' }, { name: 'files', label: 'Photographs and documents', type: 'files', optional: true }],
    send: BACKEND ? ({ report, files }) => saveReport(a.id, report, files) : undefined,
    onSubmit: ({ report, files }) => (BACKEND || store.update('activities', a.id, { report, files }), toast.success('Report saved')),
  })

export function openAcademicForm(d?: AcademicDate, date?: string) {
  openForm({
    title: d ? 'Edit calendar date' : 'Add calendar date',
    description: d ? undefined : 'An email to all members is then drafted for you to send.',
    submitLabel: d ? 'Save date' : 'Add date',
    values: d ?? { date: date ?? fromToday(14), kind: 'Meeting' },
    fields: [
      { name: 'title', label: 'Title' },
      { name: 'kind', label: 'Type', type: 'select', options: ACADEMIC_KINDS },
      { name: 'date', label: 'Date', type: 'date', half: true },
      { name: 'end', label: 'Last day', type: 'date', half: true, optional: true },
    ],
    send: BACKEND ? async (v) => void (v.id = await saveDate({ ...v, end: v.end || null }, d?.id)) : undefined,
    onSubmit: (v) => {
      if (BACKEND) {
        if (!d) emailEvent(v.id)
        return void toast.success(d ? 'Date saved' : 'Date added to the calendar')
      }
      const row = { ...(v as Omit<AcademicDate, 'id'>), end: v.end > v.date ? v.end : '' }
      if (d) store.update('academic', d.id, row)
      else emailEvent(store.add('academic', row).id)
      toast.success(d ? 'Date saved' : 'Date added to the calendar')
    },
  })
}

const everyStudent = () => store.get().students.map((s) => s.id)

/** Opens an email about one college date or approved activity, addressed to every member student. Past events are skipped. */
export function emailEvent(id: string) {
  if (upcomingEvents(store.get()).some((e) => e.id === id)) openEmail({ to: everyStudent(), template: 'event', recordId: id })
}
export const emailCalendar = (year: number) => openEmail({ to: everyStudent(), template: 'calendar', recordId: String(year) })

/** Opens an email drafted from the reminder. Reminders for the Faculty Advisor alone need none. */
export function emailReminder(r: Reminder) {
  const to = recipientsOf(r.audience, store.get()).map((s) => s.id)
  if (to.length) openEmail({ to, template: 'reminder', recordId: r.id })
}

export function openReminderForm(by: string, r?: Reminder, values?: Partial<Reminder>) {
  openForm({
    title: r ? 'Edit reminder' : 'New reminder',
    description: `It appears under the bell of everyone you choose on the day you pick.${r ? '' : BACKEND ? ' Members are emailed as soon as you post it.' : ' An email is then drafted for you to send.'}`,
    submitLabel: r ? 'Save reminder' : 'Set reminder',
    values: r ?? { date: fromToday(1), audience: 'student', ...values },
    fields: [
      { name: 'title', label: 'Remind about' },
      { name: 'body', label: 'Message', type: 'textarea' },
      { name: 'date', label: 'Remind on', type: 'date', half: true },
      { name: 'audience', label: 'Who gets it', type: 'select', half: true, options: [{ value: 'student', label: 'All member students' }, { value: 'faculty', label: 'Faculty Advisor' }, { value: 'all', label: 'Everyone' }, ...store.get().activities.filter((a) => a.status === 'Approved').map((a) => ({ value: `activity:${a.id}`, label: `Registered for ${a.title}` })), ...studentOptions()] },
    ],
    send: BACKEND ? (v) => change(r ? 'PUT' : 'POST', r ? `/reminders/${r.id}` : '/reminders', v) : undefined,
    onSubmit: (v) => {
      if (BACKEND) return void toast.success(r ? 'Reminder saved' : v.audience === 'faculty' ? 'Reminder set' : 'Reminder set and emailed')
      if (r) store.update('reminders', r.id, { ...v, readBy: [] })
      else {
        const created = store.add('reminders', { ...(v as Omit<Reminder, 'id'>), by, readBy: [] })
        emailReminder(created)
      }
      toast.success(r ? 'Reminder saved' : v.date <= today() ? 'Reminder sent' : `Reminder set for ${fmtDate(v.date)}`)
    },
  })
}

export function openFundingForm(f?: Funding) {
  openForm({
    title: f ? 'Edit funding' : 'Add funding',
    description: f ? undefined : 'Students are notified. They see the details and apply on the link you add.',
    submitLabel: f ? 'Save funding' : 'Add funding',
    values: f ? { ...f, ownerId: f.ownerId || 'none' } : { type: 'IEEE Grant', deadline: fromToday(30), ownerId: 'none' },
    fields: [
      { name: 'title', label: 'Title' },
      { name: 'provider', label: 'Provider', half: true },
      { name: 'type', label: 'Type', type: 'select', options: FUNDING_TYPES, half: true },
      { name: 'amount', label: 'Amount in rupees', type: 'number', half: true },
      { name: 'deadline', label: 'Application deadline', type: 'date', half: true },
      { name: 'eligibility', label: 'Eligibility', type: 'textarea' },
      { name: 'link', label: 'Link to apply', type: 'url', optional: true },
      { name: 'ownerId', label: 'Handled by', type: 'select', options: [{ value: 'none', label: 'Not assigned' }, ...studentOptions()] },
    ],
    send: BACKEND ? (v) => change(f ? 'PUT' : 'POST', f ? `/funding/${f.id}` : '/funding', { ...v, ownerId: v.ownerId === 'none' ? null : v.ownerId }) : undefined,
    onSubmit: (v) => {
      if (BACKEND) return void toast.success(f ? 'Funding saved' : 'Funding added')
      const row = { ...v, ownerId: v.ownerId === 'none' ? '' : v.ownerId }
      if (f) store.update('funding', f.id, row)
      else {
        const created = store.add('funding', { ...(row as unknown as Omit<Funding, 'id'>), status: 'Open', received: 0, spending: [] })
        store.notify({ title: 'New funding posted', body: `${created.title}, from ${created.provider}. Apply by ${fmtDate(created.deadline)}.`, audience: 'student', link: `/funding/${created.id}` })
      }
      toast.success(f ? 'Funding saved' : 'Funding added. Students are notified.')
    },
  })
}

export const openReceiptForm = (f: Funding) =>
  openForm({
    title: 'Record money received', submitLabel: 'Save', values: { received: f.received || f.amount, files: f.files },
    fields: [{ name: 'received', label: 'Amount received in rupees', type: 'number' }, { name: 'files', label: 'Payment confirmation', type: 'files', proof: true, optional: true }],
    send: BACKEND ? ({ received, files }) => saveWithFiles('PUT', `/funding/${f.id}/received`, { received, files }) : undefined,
    onSubmit: ({ received, files }) => (BACKEND || store.update('funding', f.id, { received, files }), toast.success('Money received is saved')),
  })

export const openSpendingForm = (f: Funding) =>
  openForm({
    title: `Spending from ${f.title}`, submitLabel: 'Add entry', values: { date: today() },
    fields: [{ name: 'head', label: 'Spent on' }, { name: 'amount', label: 'Amount in rupees', type: 'number', half: true }, { name: 'date', label: 'Date', type: 'date', half: true }, { name: 'files', label: 'Bill or receipt', type: 'files', proof: true }],
    send: BACKEND ? ({ head, amount, date, files }) => saveWithFiles('POST', `/funding/${f.id}/spending`, { head, amount, date, files }) : undefined,
    onSubmit: ({ head, amount, date, files }) => (BACKEND || store.update('funding', f.id, (x) => ({ spending: [...x.spending, { id: uid('z'), head, amount, date, files }] })), toast.success('Spending recorded')),
  })

/** Adds or replaces the receipts of an entry, also after the account is closed. */
export const openReceiptFilesForm = (f: Funding, entry: Funding['spending'][number]) =>
  openForm({
    title: `Receipts for ${entry.head}`, submitLabel: 'Save receipts', values: { files: entry.files },
    fields: [{ name: 'files', label: 'Bills and receipts', type: 'files', proof: true }],
    send: BACKEND ? ({ files }) => saveWithFiles('PUT', `/funding/${f.id}/spending/${entry.id}/files`, { files }) : undefined,
    onSubmit: ({ files }) => (BACKEND || store.update('funding', f.id, (x) => ({ spending: x.spending.map((s) => (s.id === entry.id ? { ...s, files } : s)) })), toast.success('Receipts saved')),
  })
