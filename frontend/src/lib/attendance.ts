import { toast } from 'sonner'
import { openForm } from '@/components/common/dialogs'
import { BACKEND } from '@/lib/api'
import { today } from '@/lib/dates'
import { act, change } from '@/lib/records'
import { studentOptions } from '@/lib/record-forms'
import { store } from '@/store/store'
import type { AttendanceSession, Student } from '@/types'

// Letters and digits that look or sound alike, such as O and 0, are left out because the code is read aloud and typed.
const SYMBOLS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), (n) => SYMBOLS[n % SYMBOLS.length]).join('')
const clean = (text: string) => text.replace(/\s/g, '').toUpperCase()

export const presentIn = (s: AttendanceSession) => s.members.filter((m) => m.status === 'Present').length
export const absentIn = (s: AttendanceSession) => s.members.filter((m) => m.status === 'Absent').length

/** The Faculty Advisor can start a session at any time. It opens at once, with its own code. */
export const openSessionForm = () =>
  openForm({
    title: 'Start attendance session', submitLabel: 'Start session',
    description: 'You get a code to tell the members. It works until you end the session.',
    fields: [
      { name: 'title', label: 'What is it for?', hint: 'For example, weekly meeting' },
      { name: 'members', label: 'Who should attend', type: 'checks', options: studentOptions(), optional: true, hint: 'Leave empty for all member students' },
    ],
    send: BACKEND ? ({ title, members }) => change('POST', '/sessions', { title, members }) : undefined,
    onSubmit: ({ title, members }) => {
      if (BACKEND) return void toast.success('Session started. Tell members the code.')
      const ids: string[] = members.length ? members : store.get().students.map((s) => s.id)
      store.add('sessions', { title, date: today(), startedAt: new Date().toISOString(), code: newCode(), members: ids.map((studentId) => ({ studentId, status: 'Pending' })) })
      toast.success('Session started. Tell members the code.')
    },
  })

/** Replaces the code of a running session. The earlier code stops working. */
export const renewCode = (s: AttendanceSession) => (BACKEND ? act('POST', `/sessions/${s.id}/code`) : store.update('sessions', s.id, { code: newCode() }))

/** Ends the session. Members who did not mark their attendance are marked absent. */
export const endSession = (s: AttendanceSession) =>
  BACKEND ? act('DELETE', `/sessions/${s.id}/code`) : store.update('sessions', s.id, (x) => ({ code: '', members: x.members.map((m) => (m.status === 'Pending' ? { ...m, status: 'Absent' } : m)) }))

export const setStatus = (id: string, studentId: string, status: 'Present' | 'Absent') =>
  BACKEND ? act('PUT', `/sessions/${id}/members/${studentId}`, undefined, { status }) : store.update('sessions', id, (x) => ({ members: x.members.map((m) => (m.studentId === studentId ? { ...m, status } : m)) }))

/** Marks the student present at the session or event with this code, and returns its title, or says what is wrong. */
function markPresent(student: Student, code: string, collegeId: string): { title: string } | { error: string } {
  const db = store.get()
  const session = db.sessions.find((s) => s.code && s.code === clean(code))
  const event = db.events.find((e) => e.code && e.code === clean(code))
  const activity = event && db.activities.find((a) => a.id === event.activityId)
  if (!session && !activity) return { error: 'No open attendance session has this code. Check it with the person who gave it to you.' }
  if (clean(collegeId) !== clean(student.enrollment)) return { error: 'This is not your college ID. You can only mark your own attendance.' }
  if (session) {
    if (!session.members.some((m) => m.studentId === student.id)) return { error: `You are not on the list for ${session.title}. Ask the Faculty Advisor.` }
    setStatus(session.id, student.id, 'Present')
    return { title: session.title }
  }
  if (!activity!.participants.some((p) => p.studentId === student.id)) return { error: `You are not registered for ${activity!.title}. Ask the event team to register you.` }
  store.update('activities', activity!.id, (a) => ({ participants: a.participants.map((p) => (p.studentId === student.id ? { ...p, attendance: 'Present' } : p)) }))
  return { title: activity!.title }
}

export function openAttendanceForm(student: Student, values: { code: string; collegeId: string } = { code: '', collegeId: student.enrollment }) {
  openForm({
    title: 'Mark my attendance', description: 'The Faculty Advisor or the event team tells you the code.', submitLabel: 'Mark me present', values,
    fields: [
      { name: 'code', label: 'Session code', half: true },
      { name: 'collegeId', label: 'College ID', half: true },
    ],
    send: BACKEND ? async (v) => {
      v.title = (await change<{ title: string }>('POST', '/attendance', { code: v.code, collegeId: v.collegeId })).title
    } : undefined,
    onSubmit: ({ code, collegeId, title }) => {
      const result = title ? { title } : markPresent(student, code, collegeId)
      if ('title' in result) return toast.success(`You are marked present for ${result.title}`)
      toast.error(result.error)
      openAttendanceForm(student, { code, collegeId })
    },
  })
}
